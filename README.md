Exora — Secure Online Examination Platform
A role-based online examination platform with AI-assisted descriptive evaluation and examination activity monitoring.
Exora is a web-based examination management system designed to help administrators, teachers, and students manage online examinations. It combines a React and TypeScript frontend with a Java Spring Boot backend, PostgreSQL database, and Google Gemini API integration.
The platform supports examination creation, classroom management, timed student attempts, automatic multiple-choice evaluation, AI-assisted descriptive grading, and teacher-controlled result finalization.

1. Project Overview
Exora aims to make online examinations more organized, accessible, and manageable through a centralized platform.
Objectives

Simplify examination creation and management.
Provide separate access for administrators, teachers, and students.
Support classroom-based examination assignments.
Enforce examination duration and attempt limits.
Provide students with an online examination interface.
Help teachers review student submissions and examination activity.
Support descriptive-answer evaluation through AI-generated suggestions.

2. User Roles



Role
Responsibilities




Administrator
Manage platform administration and teacher accounts.


Teacher
Create examinations, manage questions and classrooms, assign exams, and review student results.


Student
Register, join classrooms, attempt assigned examinations, and view finalized results.



3. Key Features
Authentication and Administration

Student registration and login.
Role-based authentication and authorization.
Administrator-managed teacher accounts.
Password hashing using BCrypt.
Session-based authentication.
CSRF protection.
Logout with session invalidation.

Teacher Features

Create examinations.
Configure examination duration and attempt limits.
Set examination opening and closing times.
Create multiple-choice and descriptive questions.
Publish and archive examinations.
Create classrooms with unique join codes.
Assign published examinations to classrooms.
View student attempts and submission timestamps.
Review student answers and examination activity.
Review AI-generated grading suggestions.
Enter final descriptive-answer marks.
Finalize examination results.

Student Features

Register and log in.
Join classrooms using classroom codes.
View published examinations assigned to their classrooms.
Start and resume examination attempts.
Answer multiple-choice and descriptive questions.
Save examination answers.
Submit completed examinations.
Automatic submission when the server-side examination deadline is reached.
View attempt history and examination results.

Examination Management

Examination statuses: DRAFT, PUBLISHED, and ARCHIVED.
Configurable examination duration.
Configurable attempt limits.
Examination availability windows.
Classroom-based exam assignment.
Server-side attempt expiry enforcement.
Automatic multiple-choice evaluation.
Descriptive-answer storage for review and grading.

AI-Assisted Descriptive Evaluation
Exora integrates Google's Gemini API to assist teachers with descriptive-answer evaluation.
The workflow is:

A student submits an examination.
The teacher requests AI-assisted evaluation.
The system sends the question, model answer, grading guidelines, maximum marks, and student response to Gemini.
Gemini returns suggested marks and feedback.
Exora validates and stores the suggestion.
The teacher reviews the suggestion and enters or adjusts the final marks.
Results are finalized after all answered descriptive questions have been reviewed.

Important: AI-generated marks are suggestions, not automatic final grades. Teachers retain control over final descriptive-answer evaluation.
Examination Activity Monitoring

Records supported browser activity events during active attempts.
Provides teachers with event histories and timestamps.
Displays event-count-based review indicators.

The current indicators are:



Recorded Events
Indicator




0
NORMAL


1–4
REVIEW


5 or more
HIGH



These indicators help teachers identify attempts that may require review. They are heuristic indicators, not proof of cheating or a guarantee of device-level lockdown.

4. Technology Stack



Component
Technology




Frontend
React 19


Programming Language
TypeScript


Build Tool
Vite 8


Routing
React Router 7


Styling
Tailwind CSS 4 and CSS


Backend
Java 21


Backend Framework
Spring Boot 4.2


API Architecture
REST APIs


Security
Spring Security


Authentication
HTTP session-based authentication


Password Hashing
BCrypt


ORM
Spring Data JPA / Hibernate


Database
PostgreSQL


AI Integration
Google Gemini API


Backend Build Tool
Maven


Version Control
Git and GitHub




5. System Architecture
Exora uses a frontend-backend architecture. The frontend communicates with the Spring Boot REST API, which manages authentication, business logic, database operations, and external AI integration.
                   EXORA PLATFORM
                         |
             +-----------+-----------+
             |                       |
          FRONTEND                BACKEND
             |                       |
       React + TypeScript       Java Spring Boot
             |                       |
          Vite UI                REST APIs
             |                       |
             +-----------+-----------+
                         |
                  APPLICATION SERVICES
                         |
             +-----------+-----------+
             |                       |
         PostgreSQL             Google Gemini
          Database                  API


6. Project Folder Structure
The repository is organized into separate frontend and backend applications.
exora/
|
|-- backend/
|   |-- src/
|   |   |-- main/
|   |   |   |-- java/com/exora/backend/
|   |   |   |   |-- config/
|   |   |   |   |-- controller/
|   |   |   |   |-- entity/
|   |   |   |   |-- enums/
|   |   |   |   |-- repository/
|   |   |   |   |-- service/
|   |   |   |
|   |   |   |-- resources/
|   |   |       |-- application.properties
|   |   |       |-- db/migrations/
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
|-- .gitignore

Backend Package Responsibilities



Package
Responsibility




config
Security configuration and administrator initialization.


controller
REST API endpoints.


entity
Database entities and domain models.


enums
Application role and status definitions.


repository
Database access through Spring Data JPA.


service
Authentication, examination, classroom, attempt, and AI business logic.




7. System Requirements
Install the following before running Exora:

Java 21 or newer.
Node.js 20.19+ or 22.12+.
npm.
Git.
PostgreSQL database or a compatible hosted PostgreSQL service.

A Google Gemini API key is required for AI-assisted descriptive evaluation.

8. Environment Configuration
Configure the backend using environment variables. Do not commit credentials or API keys to the repository.



Environment Variable
Purpose




EXORA_JDBC_URL
PostgreSQL JDBC connection URL.


EXORA_DB_USER
Database username.


EXORA_DB_PASSWORD
Database password.


EXORA_ADMIN_EMAIL
Initial administrator email.


EXORA_ADMIN_PASSWORD
Initial administrator password.


EXORA_ADMIN_NAME
Initial administrator name.


EXORA_FRONTEND_ORIGIN
Allowed frontend origin for CORS.


EXORA_DEV_USERNAME
Optional development teacher username.


EXORA_DEV_PASSWORD
Optional development teacher password.


GEMINI_API_KEY
Google Gemini API key.



The initial administrator account is created during application startup when the administrator email and password are configured and the account does not already exist.
The optional development teacher account requires a configured username and password.
The Gemini model is configured through the gemini.api.model application property and has a fallback setting in the service.
Security Notice

Never commit .env files, database passwords, administrator credentials, or API keys.
Use environment variables or development environment secrets.
Use separate production configuration for deployed environments.
Do not use development credentials in production.


9. Installation and Setup
Follow these steps to run Exora locally.
Prerequisites
Install the following:

Java 21 or newer.
Node.js 20.19+ or 22.12+.
npm.
Git.
A PostgreSQL database.

A Google Gemini API key is required for AI-assisted descriptive evaluation.
Step 1: Clone the Repository
git clone https://github.com/zaibaashaikali2606-collab/exora.git
cd exora

Step 2: Configure Environment Variables
Configure the backend environment variables listed in Section 8.
Set them in your local environment or development environment secrets. Do not commit credentials or API keys to GitHub.
Step 3: Start the Backend
Open a terminal in the repository root:
cd backend
./mvnw spring-boot:run

The backend runs on port 8080 by default.
Verify the backend using:
http://localhost:8080/api/health

Step 4: Configure and Start the Frontend
Open a second terminal in the repository root:
cd frontend
npm install

Create a file named .env.local inside the frontend directory and add:
VITE_API_BASE_URL=http://127.0.0.1:8080

Start the frontend:
npm run dev

Open the local URL displayed in the terminal.
Step 5: Run Project Checks
Backend tests:
cd backend
./mvnw test

Frontend production build:
cd frontend
npm run build

Frontend lint:
npm run lint

Note: Both backend and frontend must be running for the complete application to work.

10. API Overview
The backend provides REST endpoints grouped by application functionality.



API Area
Endpoint
Purpose




Authentication
/api/auth/**
Registration, login, current-user lookup, and logout.


Health
/api/health
Backend health check.


Administration
/api/admin/**
Administrator operations.


Examinations
/api/exams/**
Create, list, publish, and archive examinations.


Questions
/api/exams/**
Examination question management.


Teacher Classrooms
/api/teacher/classrooms/**
Classroom creation and exam assignments.


Student Classrooms
/api/student/classrooms/**
View and join classrooms.


Student Attempts
/api/student/**
Start, resume, save, submit, and view results.


Teacher Results
/api/teacher/**
Review attempts, answers, monitoring events, and grades.


AI Integration
/api/ai/generate
Gemini text generation endpoint.



Example Endpoints
POST /api/auth/register/student
POST /api/auth/login
GET  /api/auth/me
POST /api/auth/logout

POST /api/exams
GET  /api/exams
PATCH /api/exams/{examId}/publish
PATCH /api/exams/{examId}/archive

POST /api/teacher/classrooms
POST /api/student/classrooms/join

POST /api/student/exams/{examId}/attempts
GET  /api/student/exams/{examId}/attempts/active
POST /api/student/attempts/{attemptId}/submit
GET  /api/student/attempts/results

GET  /api/teacher/exams/{examId}/attempts
GET  /api/teacher/attempts/{attemptId}/answers
POST /api/teacher/attempts/{attemptId}/grade-descriptive
POST /api/teacher/attempts/{attemptId}/finalize-results

Authenticated endpoints require the appropriate role and session. The frontend must also handle the CSRF token required for protected state-changing requests.

11. Security Implementation
Exora uses Spring Security to protect application resources.
Implemented security measures include:

BCrypt password hashing.
Session-based authentication.
Role-based endpoint authorization.
CSRF protection configured for a single-page application.
Session ID renewal after authentication.
Session invalidation during logout.
Configurable CORS origin.
Ownership checks for teacher examination and result operations.
Student ownership checks for examination attempts.

The application uses the roles ADMIN, TEACHER, and STUDENT.
Browser activity monitoring supports teacher review. It should not be interpreted as complete operating-system or device-level examination lockdown.

12. Running Project Checks
Backend Tests
From the repository root:
cd backend
./mvnw test

Frontend Production Build
From the repository root:
cd frontend
npm run build

Frontend Lint
cd frontend
npm run lint

These commands run the available project checks. Test and build success should be verified in the environment where the project is being evaluated.

13. Current Development Status
Exora has implemented the main workflows for authentication, examination management, classrooms, student examination attempts, result review, and AI-assisted descriptive evaluation.
Implemented Functionality

Role-based registration and authentication.
Administrator and teacher management.
Classroom creation and joining.
Examination creation, publishing, and archiving.
Multiple-choice and descriptive questions.
Examination duration and attempt limits.
Classroom-based examination assignments.
Student attempt creation, resumption, saving, and submission.
Server-side examination expiry enforcement.
Automatic multiple-choice marking.
Gemini-assisted descriptive grading suggestions.
Teacher-controlled descriptive grading and result finalization.
Examination activity event recording and teacher review indicators.

Future Improvements

Expanded examination security and monitoring.
More detailed examination analytics.
Additional automated testing.
Production deployment and optimization.
Further improvements to accessibility and user experience.


14. Project Information



Detail
Information




Project Name
Exora


Project Type
Web-Based Secure Online Examination Platform


Project Category
College Software Engineering Project


Development Approach
Collaborative Development


Version Control
Git and GitHub



Developed as a collaborative project to explore full-stack web development, secure authentication, examination workflows, database management, and AI integration.

15. Contribution Guidelines
Contributions and improvements are welcome.

Create a separate feature branch.
Make changes within the assigned area.
Test changes before submitting.
Submit a Pull Request.
Review changes before merging.

Avoid committing credentials, personal configuration files, generated build files, or other sensitive information.

EXORA — Making Online Examinations Smarter, Simpler, and More Organized.
