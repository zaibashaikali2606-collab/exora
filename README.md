# EXORA
### Secure Online Examination Platform

Exora is a web-based online examination platform designed to make examinations easier to create, manage, conduct, and monitor.

The platform provides separate role-based dashboards for administrators, teachers, and students. It combines a React frontend with a Java Spring Boot backend and a PostgreSQL database.

---

## 1. Project Objectives

- Simplify online examination management.
- Provide secure role-based access.
- Allow teachers to create and manage examinations.
- Enable students to take examinations online.
- Enforce examination duration and attempt policies.
- Provide teachers with student attempt and result information.

## 2. User Roles

| Role | Responsibilities |
|------|------------------|
| Administrator | Manage the platform and create teacher accounts. |
| Teacher | Create exams, manage questions, organize classrooms, publish exams, and review results. |
| Student | Register, access available exams, attempt examinations, and view results. |

## 3. Key Features

### Authentication and Administration
- Student registration and login.
- Role-based authentication and authorization.
- Administrator-managed teacher account creation.
- Session-based authentication and CSRF protection.

### Teacher Features
- Create, edit, and manage examinations.
- Set examination duration and attempt limits.
- Add multiple-choice and descriptive questions.
- Publish examinations.
- Manage classrooms and examination assignments.
- Review student examination attempts and results.

### Student Features
- View published examinations.
- Start and resume examination attempts.
- Save answers.
- Submit completed examinations.
- Automatic submission when examination time expires.
- View examination results.

### Examination Management
- Examination status management.
- Server-side examination timer enforcement.
- Attempt limit enforcement.
- Multiple-choice answer evaluation.
- Descriptive answer storage.
- Examination activity event tracking.

---

## 4. Technology Stack

| Component | Technology |
|-----------|------------|
| Frontend | React |
| Programming Language | TypeScript |
| Build Tool | Vite |
| Styling | CSS |
| Backend | Java Spring Boot |
| API Architecture | REST APIs |
| Security | Spring Security |
| Database | PostgreSQL |
| ORM | Spring Data JPA / Hibernate |
| AI Integration | Google Gemini API |
| Version Control | Git and GitHub |

---

## 5. Project Architecture

Exora follows a frontend-backend architecture.

```text
                 EXORA PLATFORM
                       |
          +------------+------------+
          |                         |
      FRONTEND                  BACKEND
          |                         |
    React + Vite              Spring Boot
    TypeScript                REST APIs
          |                         |
          +------------+------------+
                       |
                   DATABASE
                       |
                   PostgreSQL
                       |
                AI INTEGRATION
                  Gemini API
```

---

## 6. Project Folder Structure

```text
exora/
|
|-- backend/
|   |-- src/
|   |   |-- main/
|   |   |   |-- java/com/exora/backend/
|   |   |   |       |-- controller/
|   |   |   |       |-- entity/
|   |   |   |       |-- repository/
|   |   |   |       |-- service/
|   |   |   |
|   |   |   |-- resources/
|   |   |
|   |   |-- test/
|   |
|   |-- pom.xml
|   |-- mvnw
|
|-- frontend/
|   |-- src/
|   |-- public/
|   |-- package.json
|   |-- vite.config.ts
|
|-- README.md
```

---

## 7. Requirements

Install the following before running the application:

- Java 21 or newer
- Node.js 20.19+ or 22.12+
- npm
- PostgreSQL
- Git

---

## 8. Backend Configuration

The backend requires the following environment variables:

| Variable | Description |
|----------|-------------|
| EXORA_JDBC_URL | PostgreSQL connection URL |
| EXORA_DB_USER | Database username |
| EXORA_DB_PASSWORD | Database password |
| EXORA_ADMIN_EMAIL | Initial administrator email |
| EXORA_ADMIN_PASSWORD | Initial administrator password |
| EXORA_ADMIN_NAME | Initial administrator name |
| EXORA_FRONTEND_ORIGIN | Allowed frontend origin |
| EXORA_DEV_USERNAME | Optional development username |
| EXORA_DEV_PASSWORD | Development account password |
| GEMINI_API_KEY | Google Gemini API key |

The initial administrator is created when the administrator email and password are configured.

**Security notice:** Never commit database credentials, passwords, API keys, or private environment files to GitHub. Use environment variables or GitHub Codespaces secrets.

---

## 9. Installation and Setup

### Step 1: Clone the repository

```bash
git clone https://github.com/zaibashaikali2606-collab/exora.git
cd exora
```

### Step 2: Configure PostgreSQL

Create a PostgreSQL database and configure the required backend environment variables.

### Step 3: Start the backend

Open a terminal:

```bash
cd backend
./mvnw spring-boot:run
```

The backend runs on port:

```text
8080
```

Health-check endpoint:

```text
/api/health
```

### Step 4: Start the frontend

Open another terminal from the repository root:

```bash
cd frontend
npm install
```

Configure the frontend API URL in `frontend/.env.local`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8080
```

Start the development server:

```bash
npm run dev -- --host 0.0.0.0
```

Open the address provided by Vite. In GitHub Codespaces, use the forwarded port shown in the Ports panel.

---

## 10. API Overview

The backend exposes REST endpoints for the following operations:

| API Area | Purpose |
|----------|---------|
| Authentication | Registration, login, logout, and current user |
| Administration | Teacher account management |
| Examinations | Exam creation and management |
| Questions | Exam question management |
| Student Examinations | Published exam access |
| Exam Attempts | Starting, saving, resuming, and submitting attempts |
| Teacher Results | Reviewing student attempts and results |
| Exam Activity | Recording examination activity events |
| AI Integration | Gemini API integration |

Health check:

```http
GET /api/health
```

---

## 11. Running Project Checks

### Backend tests

```bash
cd backend
./mvnw test
```

### Frontend production build

```bash
cd frontend
npm run build
```

---

## 12. Development Status

Exora is under active development.

The authentication, examination management, student attempt workflow, and teacher management functionality have been implemented. Further development and testing are ongoing.

### Planned Enhancements

- AI-assisted descriptive answer evaluation.
- Enhanced examination security and monitoring.
- Additional examination analytics.
- Production deployment and optimization.

---

## 13. Project Team

Developed as a collaborative college-level software engineering project.

**Project Name:** Exora  
**Project Type:** Web-Based Secure Online Examination Platform

---

## 14. Contribution Guidelines

Contributions and improvements are welcome.

1. Create a separate feature branch.
2. Make changes within the assigned area.
3. Test your changes.
4. Submit a Pull Request.
5. Review changes before merging into the main branch.

Avoid committing secrets, credentials, generated build files, or personal configuration files.

---

**EXORA — Making Online Examinations Smarter, Simpler, and More Organized.**
