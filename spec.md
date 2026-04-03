# CrisisWatch AI - Natural Disaster Prediction System

## Current State
New project. No existing application files.

## Requested Changes (Diff)

### Add
- Full-stack natural disaster prediction and monitoring dashboard
- Backend: data models for disaster events, risk assessments, alerts, prediction model stats
- Frontend: dark ops-center dashboard with real-time risk monitoring, interactive map, charts, alerts feed

### Modify
- N/A (new project)

### Remove
- N/A (new project)

## Implementation Plan

### Backend (Motoko)
- Disaster event data model: id, type (earthquake/flood/hurricane/wildfire), location, magnitude/intensity, timestamp, severity (low/medium/high/severe)
- Risk assessment model: globalRiskScore (0-10), breakdown by disaster type (percentage), last updated timestamp
- Alert model: id, type, location, severity, description, timestamp, status (active/resolved)
- Historical data model: time series data points per disaster type per period
- Prediction model stats: name, accuracy, lastRun, status
- CRUD APIs: getAlerts, getRiskAssessment, getRecentEvents, getHistoricalData, getPredictionModels
- Seed with realistic sample data

### Frontend (React + TypeScript)
- App shell: fixed top header with brand, nav, search, notifications, user menu
- Left icon-only sidebar with nav icons
- Dashboard main view with multi-column card grid:
  - Active Alerts card: list with severity pills
  - Global Risk Map card: SVG world map with choropleth overlays + disaster legend
  - Current Risk Level gauge (semi-circular) + Disaster Risk Breakdown bars
  - Historical Trend charts (line charts for seismic, floods, hurricanes, wildfires)
  - Live Event Feed card
  - Prediction Models table card
  - Recent Significant Events list card
- Tab navigation: Dashboard, Risk Map, Reports, Alerts, Historical Data
- Dark deep blue-black theme with teal/cyan accents and severity color spectrum
- Recharts for line charts and gauge
- All data sourced from backend actor
