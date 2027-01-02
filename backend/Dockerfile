# Stage 1: Build the React frontend
FROM node:24-alpine AS frontend-build

WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build


# Stage 2: Build the Spring Boot backend
FROM eclipse-temurin:21-jdk AS backend-build

WORKDIR /workspace

COPY backend/ ./backend/

COPY --from=frontend-build /frontend/dist/ \
    /workspace/backend/src/main/resources/static/

WORKDIR /workspace/backend

RUN chmod +x mvnw && ./mvnw clean package -DskipTests


# Stage 3: Run the combined application
FROM eclipse-temurin:21-jre

WORKDIR /app

COPY --from=backend-build \
    /workspace/backend/target/backend-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -Dserver.port=${PORT:-8080} -jar app.jar"]
