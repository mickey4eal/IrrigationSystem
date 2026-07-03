# syntax=docker/dockerfile:1

# 1) Build the React frontend
FROM node:20-alpine AS frontend
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) Build & publish the .NET API, baking the SPA into wwwroot
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY src/ ./src/
RUN dotnet restore src/IrrigationSystem.Api/IrrigationSystem.Api.csproj
COPY --from=frontend /frontend/dist ./src/IrrigationSystem.Api/wwwroot
RUN dotnet publish src/IrrigationSystem.Api/IrrigationSystem.Api.csproj -c Release -o /app

# 3) Runtime image
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=backend /app ./
ENV ASPNETCORE_URLS=http://+:8080
# SQLite lives in a mounted volume so data survives container restarts.
ENV ConnectionStrings__Default="Data Source=/data/irrigation.db"
EXPOSE 8080
VOLUME ["/data"]
ENTRYPOINT ["dotnet", "IrrigationSystem.Api.dll"]
