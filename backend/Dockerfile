FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /workspace
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
RUN mvn -B -f backend/pom.xml -DskipTests package

FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 10001 shelvesense \
    && mkdir -p /app/uploads \
    && chown -R shelvesense:shelvesense /app
COPY --from=build --chown=shelvesense:shelvesense \
    /workspace/backend/target/shelvesense-backend-0.0.1-SNAPSHOT.jar /app/app.jar
USER shelvesense
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
