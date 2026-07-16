from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import io
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Any

from fastapi import FastAPI, APIRouter, Request, Response, HTTPException, Depends, Query
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# ---------- Setup ----------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="AI Smart Attendance System")
api = APIRouter(prefix="/api")

JWT_ALGO = "HS256"
JWT_SECRET = os.environ.get("JWT_SECRET", "changeme")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Utils ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_token(user_id: str, role: str, minutes: int = 60 * 24) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=minutes),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def strip_id(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    return doc


async def get_current_user(request: Request) -> dict:
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = await db.users.find_one({"id": payload["sub"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return strip_id(user)


def require_roles(*roles: str):
    async def dep(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return dep


# ---------- Models ----------
class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str
    profile_photo: Optional[str] = None
    roll_number: Optional[str] = None
    department: Optional[str] = None
    semester: Optional[str] = None
    section: Optional[str] = None
    phone: Optional[str] = None


class StudentIn(BaseModel):
    name: str
    email: EmailStr
    password: str = "student123"
    roll_number: str
    phone: Optional[str] = ""
    department: str
    semester: str
    section: str
    profile_photo: Optional[str] = ""
    face_descriptors: Optional[List[List[float]]] = None  # list of 128-length embeddings


class TeacherIn(BaseModel):
    name: str
    email: EmailStr
    password: str = "teacher123"
    phone: Optional[str] = ""
    department: str


class SubjectIn(BaseModel):
    name: str
    code: str
    department: str
    semester: str
    teacher_id: Optional[str] = ""


class DepartmentIn(BaseModel):
    name: str
    code: str


class ClassIn(BaseModel):
    name: str
    department: str
    semester: str
    section: str


class AttendanceMarkIn(BaseModel):
    student_id: str
    subject_id: str
    confidence: float
    captured_image: Optional[str] = ""  # base64
    status: str = "present"  # present/absent/late
    method: str = "ai"  # ai/manual/qr


class AttendanceSessionIn(BaseModel):
    subject_id: str
    class_name: Optional[str] = ""


# ---------- Auth ----------
@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_token(user["id"], user["role"])
    response.set_cookie("access_token", token, httponly=True, samesite="lax", max_age=86400, path="/")
    return {"token": token, "user": strip_id(dict(user))}


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


# ---------- Departments ----------
@api.get("/departments")
async def list_departments(user: dict = Depends(get_current_user)):
    docs = await db.departments.find({}, {"_id": 0}).to_list(1000)
    return docs


@api.post("/departments")
async def create_department(data: DepartmentIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.departments.insert_one(doc)
    return strip_id(doc)


@api.delete("/departments/{dept_id}")
async def delete_department(dept_id: str, user: dict = Depends(require_roles("admin"))):
    await db.departments.delete_one({"id": dept_id})
    return {"ok": True}


# ---------- Subjects ----------
@api.get("/subjects")
async def list_subjects(user: dict = Depends(get_current_user)):
    q = {}
    if user["role"] == "teacher":
        q = {"teacher_id": user["id"]}
    elif user["role"] == "student":
        q = {"department": user.get("department"), "semester": user.get("semester")}
    docs = await db.subjects.find(q, {"_id": 0}).to_list(1000)
    return docs


@api.post("/subjects")
async def create_subject(data: SubjectIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.subjects.insert_one(doc)
    return strip_id(doc)


@api.delete("/subjects/{sid}")
async def delete_subject(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.subjects.delete_one({"id": sid})
    return {"ok": True}


# ---------- Classes ----------
@api.get("/classes")
async def list_classes(user: dict = Depends(get_current_user)):
    docs = await db.classes.find({}, {"_id": 0}).to_list(1000)
    return docs


@api.post("/classes")
async def create_class(data: ClassIn, user: dict = Depends(require_roles("admin"))):
    doc = {"id": str(uuid.uuid4()), **data.model_dump(), "created_at": now_iso()}
    await db.classes.insert_one(doc)
    return strip_id(doc)


@api.delete("/classes/{cid}")
async def delete_class(cid: str, user: dict = Depends(require_roles("admin"))):
    await db.classes.delete_one({"id": cid})
    return {"ok": True}


# ---------- Students ----------
@api.get("/students")
async def list_students(
    q: Optional[str] = None,
    department: Optional[str] = None,
    semester: Optional[str] = None,
    section: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    query: dict = {"role": "student"}
    if department:
        query["department"] = department
    if semester:
        query["semester"] = semester
    if section:
        query["section"] = section
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"roll_number": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
        ]
    docs = await db.users.find(query, {"_id": 0, "password_hash": 0}).to_list(2000)
    return docs


@api.post("/students")
async def create_student(data: StudentIn, user: dict = Depends(require_roles("admin", "teacher"))):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already exists")
    if await db.users.find_one({"roll_number": data.roll_number, "role": "student"}):
        raise HTTPException(status_code=400, detail="Roll number exists")
    doc = {
        "id": str(uuid.uuid4()),
        "role": "student",
        "email": email,
        "name": data.name,
        "roll_number": data.roll_number,
        "phone": data.phone,
        "department": data.department,
        "semester": data.semester,
        "section": data.section,
        "profile_photo": data.profile_photo or "",
        "face_descriptors": data.face_descriptors or [],
        "password_hash": hash_password(data.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    return strip_id(dict(doc))


@api.put("/students/{sid}")
async def update_student(sid: str, data: dict, user: dict = Depends(require_roles("admin", "teacher", "student"))):
    if user["role"] == "student" and user["id"] != sid:
        raise HTTPException(status_code=403, detail="Forbidden")
    allowed = {"name", "phone", "profile_photo", "face_descriptors", "department", "semester", "section"}
    upd = {k: v for k, v in data.items() if k in allowed}
    if not upd:
        return {"ok": True}
    await db.users.update_one({"id": sid, "role": "student"}, {"$set": upd})
    return {"ok": True}


@api.delete("/students/{sid}")
async def delete_student(sid: str, user: dict = Depends(require_roles("admin"))):
    await db.users.delete_one({"id": sid, "role": "student"})
    return {"ok": True}


# ---------- Teachers ----------
@api.get("/teachers")
async def list_teachers(user: dict = Depends(get_current_user)):
    docs = await db.users.find({"role": "teacher"}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return docs


@api.post("/teachers")
async def create_teacher(data: TeacherIn, user: dict = Depends(require_roles("admin"))):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email exists")
    doc = {
        "id": str(uuid.uuid4()),
        "role": "teacher",
        "email": email,
        "name": data.name,
        "phone": data.phone,
        "department": data.department,
        "password_hash": hash_password(data.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    return strip_id(dict(doc))


@api.delete("/teachers/{tid}")
async def delete_teacher(tid: str, user: dict = Depends(require_roles("admin"))):
    await db.users.delete_one({"id": tid, "role": "teacher"})
    return {"ok": True}


# ---------- Attendance ----------
@api.post("/attendance/mark")
async def mark_attendance(data: AttendanceMarkIn, user: dict = Depends(require_roles("admin", "teacher"))):
    student = await db.users.find_one({"id": data.student_id, "role": "student"})
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    subject = await db.subjects.find_one({"id": data.subject_id})
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    today = datetime.now(timezone.utc).date().isoformat()
    # Prevent duplicates same day + subject
    dup = await db.attendance.find_one({
        "student_id": data.student_id,
        "subject_id": data.subject_id,
        "date": today,
    })
    if dup:
        return {"ok": True, "duplicate": True, "record": strip_id(dict(dup))}

    doc = {
        "id": str(uuid.uuid4()),
        "student_id": data.student_id,
        "student_name": student["name"],
        "roll_number": student.get("roll_number"),
        "subject_id": data.subject_id,
        "subject_name": subject["name"],
        "subject_code": subject["code"],
        "teacher_id": user["id"],
        "teacher_name": user["name"],
        "department": student.get("department"),
        "semester": student.get("semester"),
        "date": today,
        "time": now_iso(),
        "confidence": data.confidence,
        "status": data.status,
        "method": data.method,
        "captured_image": data.captured_image or "",
    }
    await db.attendance.insert_one(doc)
    await db.logs.insert_one({
        "id": str(uuid.uuid4()),
        "type": "attendance",
        "message": f"{student['name']} marked {data.status} for {subject['name']} via {data.method}",
        "at": now_iso(),
        "user_id": user["id"],
    })
    return {"ok": True, "duplicate": False, "record": strip_id(dict(doc))}


@api.get("/attendance")
async def list_attendance(
    student_id: Optional[str] = None,
    subject_id: Optional[str] = None,
    teacher_id: Optional[str] = None,
    department: Optional[str] = None,
    semester: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    q: dict = {}
    if user["role"] == "student":
        q["student_id"] = user["id"]
    elif user["role"] == "teacher" and not student_id and not subject_id:
        q["teacher_id"] = user["id"]

    if student_id: q["student_id"] = student_id
    if subject_id: q["subject_id"] = subject_id
    if teacher_id: q["teacher_id"] = teacher_id
    if department: q["department"] = department
    if semester: q["semester"] = semester
    if date_from or date_to:
        q["date"] = {}
        if date_from: q["date"]["$gte"] = date_from
        if date_to: q["date"]["$lte"] = date_to

    docs = await db.attendance.find(q, {"_id": 0, "captured_image": 0}).sort("time", -1).to_list(5000)
    return docs


@api.put("/attendance/{aid}")
async def edit_attendance(aid: str, data: dict, user: dict = Depends(require_roles("admin", "teacher"))):
    allowed = {"status", "confidence"}
    upd = {k: v for k, v in data.items() if k in allowed}
    if not upd:
        return {"ok": True}
    await db.attendance.update_one({"id": aid}, {"$set": upd})
    await db.logs.insert_one({
        "id": str(uuid.uuid4()),
        "type": "edit",
        "message": f"Attendance {aid} edited: {upd}",
        "at": now_iso(),
        "user_id": user["id"],
    })
    return {"ok": True}


@api.delete("/attendance/{aid}")
async def delete_attendance(aid: str, user: dict = Depends(require_roles("admin", "teacher"))):
    await db.attendance.delete_one({"id": aid})
    return {"ok": True}


# ---------- Dashboard ----------
@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).date().isoformat()
    total_students = await db.users.count_documents({"role": "student"})
    total_teachers = await db.users.count_documents({"role": "teacher"})
    total_subjects = await db.subjects.count_documents({})
    present_today = len(await db.attendance.distinct("student_id", {"date": today, "status": "present"}))
    absent_today = max(total_students - present_today, 0)

    # weekly (last 7 days)
    weekly = []
    for i in range(6, -1, -1):
        d = (datetime.now(timezone.utc) - timedelta(days=i)).date().isoformat()
        c = await db.attendance.count_documents({"date": d, "status": "present"})
        weekly.append({"date": d, "count": c})

    # monthly (last 30 days)
    monthly = []
    for i in range(29, -1, -1):
        d = (datetime.now(timezone.utc) - timedelta(days=i)).date().isoformat()
        c = await db.attendance.count_documents({"date": d, "status": "present"})
        monthly.append({"date": d, "count": c})

    # subject-wise
    subjects = await db.subjects.find({}, {"_id": 0}).to_list(200)
    subject_stats = []
    for s in subjects:
        total = await db.attendance.count_documents({"subject_id": s["id"]})
        present = await db.attendance.count_documents({"subject_id": s["id"], "status": "present"})
        subject_stats.append({
            "subject": s["name"],
            "code": s["code"],
            "total": total,
            "present": present,
            "percentage": round((present / total) * 100, 1) if total > 0 else 0,
        })

    # AI accuracy = avg confidence
    pipeline = [{"$match": {"method": "ai"}}, {"$group": {"_id": None, "avg": {"$avg": "$confidence"}}}]
    ai_agg = await db.attendance.aggregate(pipeline).to_list(1)
    ai_accuracy = round(ai_agg[0]["avg"] * 100, 1) if ai_agg else 0

    attendance_pct = round((present_today / total_students) * 100, 1) if total_students > 0 else 0

    return {
        "total_students": total_students,
        "total_teachers": total_teachers,
        "total_subjects": total_subjects,
        "present_today": present_today,
        "absent_today": absent_today,
        "attendance_percentage": attendance_pct,
        "ai_accuracy": ai_accuracy,
        "weekly": weekly,
        "monthly": monthly,
        "subject_stats": subject_stats,
    }


@api.get("/dashboard/student")
async def student_dashboard(user: dict = Depends(require_roles("student"))):
    subjects = await db.subjects.find(
        {"department": user.get("department"), "semester": user.get("semester")},
        {"_id": 0}
    ).to_list(200)

    subject_data = []
    total_all = 0
    present_all = 0
    for s in subjects:
        total = await db.attendance.count_documents({"subject_id": s["id"], "student_id": user["id"]})
        present = await db.attendance.count_documents({"subject_id": s["id"], "student_id": user["id"], "status": "present"})
        # Consider all class sessions from any student in same subject as total possible
        all_sessions = len(await db.attendance.distinct("date", {"subject_id": s["id"]}))
        pct = round((present / all_sessions) * 100, 1) if all_sessions > 0 else 0
        subject_data.append({
            "subject": s["name"],
            "code": s["code"],
            "total_sessions": all_sessions,
            "attended": present,
            "percentage": pct,
        })
        total_all += all_sessions
        present_all += present

    overall = round((present_all / total_all) * 100, 1) if total_all > 0 else 0
    recent = await db.attendance.find(
        {"student_id": user["id"]},
        {"_id": 0, "captured_image": 0}
    ).sort("time", -1).to_list(20)

    return {
        "overall_percentage": overall,
        "total_sessions": total_all,
        "attended": present_all,
        "subjects": subject_data,
        "recent": recent,
    }


# ---------- Reports Export ----------
@api.get("/reports/export")
async def export_report(
    format: str = "csv",
    student_id: Optional[str] = None,
    subject_id: Optional[str] = None,
    department: Optional[str] = None,
    semester: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    user: dict = Depends(require_roles("admin", "teacher")),
):
    q: dict = {}
    if student_id: q["student_id"] = student_id
    if subject_id: q["subject_id"] = subject_id
    if department: q["department"] = department
    if semester: q["semester"] = semester
    if date_from or date_to:
        q["date"] = {}
        if date_from: q["date"]["$gte"] = date_from
        if date_to: q["date"]["$lte"] = date_to

    records = await db.attendance.find(q, {"_id": 0, "captured_image": 0}).sort("time", -1).to_list(10000)

    if format == "csv":
        import csv
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["Date", "Time", "Roll No", "Student", "Subject", "Code", "Teacher", "Status", "Confidence", "Method"])
        for r in records:
            w.writerow([r.get("date"), r.get("time"), r.get("roll_number"), r.get("student_name"),
                        r.get("subject_name"), r.get("subject_code"), r.get("teacher_name"),
                        r.get("status"), r.get("confidence"), r.get("method")])
        return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                                 headers={"Content-Disposition": "attachment; filename=attendance.csv"})

    if format == "excel":
        from openpyxl import Workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Attendance"
        ws.append(["Date", "Time", "Roll No", "Student", "Subject", "Code", "Teacher", "Status", "Confidence", "Method"])
        for r in records:
            ws.append([r.get("date"), r.get("time"), r.get("roll_number"), r.get("student_name"),
                       r.get("subject_name"), r.get("subject_code"), r.get("teacher_name"),
                       r.get("status"), r.get("confidence"), r.get("method")])
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                 headers={"Content-Disposition": "attachment; filename=attendance.xlsx"})

    if format == "pdf":
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors
        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=landscape(letter))
        styles = getSampleStyleSheet()
        elements = [Paragraph("Attendance Report", styles["Title"]), Spacer(1, 12)]
        data = [["Date", "Roll", "Student", "Subject", "Teacher", "Status", "Conf.", "Method"]]
        for r in records:
            data.append([r.get("date"), r.get("roll_number"), r.get("student_name"),
                         r.get("subject_name"), r.get("teacher_name"),
                         r.get("status"), f"{r.get('confidence', 0):.2f}", r.get("method")])
        t = Table(data, repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F46E5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.whitesmoke, colors.white]),
        ]))
        elements.append(t)
        doc.build(elements)
        buf.seek(0)
        return StreamingResponse(buf, media_type="application/pdf",
                                 headers={"Content-Disposition": "attachment; filename=attendance.pdf"})

    raise HTTPException(status_code=400, detail="Unknown format")


# ---------- Logs ----------
@api.get("/logs")
async def get_logs(user: dict = Depends(require_roles("admin"))):
    docs = await db.logs.find({}, {"_id": 0}).sort("at", -1).limit(200).to_list(200)
    return docs


# ---------- Health ----------
@api.get("/")
async def root():
    return {"ok": True, "service": "AI Smart Attendance System"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Startup seeding ----------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.subjects.create_index("id", unique=True)
    await db.attendance.create_index([("student_id", 1), ("subject_id", 1), ("date", 1)])

    admin_email = os.environ.get("ADMIN_EMAIL", "admin@school.edu")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")

    if not await db.users.find_one({"email": admin_email}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "name": "System Admin",
            "role": "admin",
            "password_hash": hash_password(admin_password),
            "created_at": now_iso(),
        })
        logger.info("Admin seeded")

    # Seed departments
    if await db.departments.count_documents({}) == 0:
        for d in [
            {"name": "Computer Science", "code": "CSE"},
            {"name": "Electronics", "code": "ECE"},
            {"name": "Mechanical", "code": "MEC"},
        ]:
            await db.departments.insert_one({"id": str(uuid.uuid4()), **d, "created_at": now_iso()})

    # Seed teachers
    if await db.users.count_documents({"role": "teacher"}) == 0:
        teachers = [
            {"name": "Dr. Sarah Chen", "email": "sarah.chen@school.edu", "department": "Computer Science"},
            {"name": "Prof. James Miller", "email": "james.miller@school.edu", "department": "Electronics"},
        ]
        for t in teachers:
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "role": "teacher",
                "password_hash": hash_password("teacher123"),
                "phone": "",
                "created_at": now_iso(),
                **t,
            })

    # Seed subjects
    if await db.subjects.count_documents({}) == 0:
        teacher = await db.users.find_one({"role": "teacher"})
        tid = teacher["id"] if teacher else ""
        subjects = [
            {"name": "Data Structures", "code": "CS201", "department": "Computer Science", "semester": "3", "teacher_id": tid},
            {"name": "Algorithms", "code": "CS301", "department": "Computer Science", "semester": "3", "teacher_id": tid},
            {"name": "Digital Electronics", "code": "EC201", "department": "Electronics", "semester": "3", "teacher_id": tid},
        ]
        for s in subjects:
            await db.subjects.insert_one({"id": str(uuid.uuid4()), **s, "created_at": now_iso()})

    # Seed students
    if await db.users.count_documents({"role": "student"}) == 0:
        students = [
            {"name": "Alex Johnson", "email": "alex.j@school.edu", "roll_number": "CS2101", "department": "Computer Science", "semester": "3", "section": "A"},
            {"name": "Priya Sharma", "email": "priya.s@school.edu", "roll_number": "CS2102", "department": "Computer Science", "semester": "3", "section": "A"},
            {"name": "Michael Lee", "email": "michael.l@school.edu", "roll_number": "CS2103", "department": "Computer Science", "semester": "3", "section": "A"},
            {"name": "Emma Wilson", "email": "emma.w@school.edu", "roll_number": "EC2101", "department": "Electronics", "semester": "3", "section": "B"},
        ]
        for s in students:
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "role": "student",
                "password_hash": hash_password("student123"),
                "phone": "",
                "profile_photo": "",
                "face_descriptors": [],
                "created_at": now_iso(),
                **s,
            })

    logger.info("Seeding complete")


@app.on_event("shutdown")
async def shutdown():
    client.close()
