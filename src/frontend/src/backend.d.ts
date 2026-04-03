import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface PredictionModel {
    id: bigint;
    status: PredictionStatus;
    name: string;
    predictedEvents: bigint;
    disasterType: DisasterType;
    lastRun: bigint;
    accuracy: number;
}
export interface DisasterEvent {
    id: bigint;
    status: DisasterStatus;
    latitude: number;
    country: string;
    description: string;
    longitude: number;
    disasterType: DisasterType;
    timestamp: bigint;
    severity: Severity;
    location: string;
    magnitude: number;
}
export interface HistoricalDataPoint {
    value: number;
    period: string;
    disasterType: DisasterType;
    timestamp: bigint;
}
export interface RiskAssessment {
    hurricaneRisk: number;
    tornadoRisk: number;
    earthquakeRisk: number;
    lastUpdated: bigint;
    floodRisk: number;
    wildfireRisk: number;
    riskLevel: Severity;
    globalRiskScore: number;
}
export interface Alert {
    id: bigint;
    status: Variant_resolved_active;
    title: string;
    country: string;
    description: string;
    disasterType: DisasterType;
    timestamp: bigint;
    severity: Severity;
    location: string;
}
export enum DisasterStatus {
    resolved = "resolved",
    active = "active",
    monitoring = "monitoring"
}
export enum DisasterType {
    flood = "flood",
    earthquake = "earthquake",
    tornado = "tornado",
    hurricane = "hurricane",
    wildfire = "wildfire"
}
export enum PredictionStatus {
    idle = "idle",
    error = "error",
    running = "running"
}
export enum Severity {
    low = "low",
    high = "high",
    severe = "severe",
    medium = "medium"
}
export enum Variant_resolved_active {
    resolved = "resolved",
    active = "active"
}
export interface backendInterface {
    addEvent(event: DisasterEvent): Promise<void>;
    getAlerts(): Promise<Array<Alert>>;
    getAllEvents(): Promise<Array<DisasterEvent>>;
    getHistoricalData(disasterType: DisasterType, period: string): Promise<Array<HistoricalDataPoint>>;
    getPredictionModels(): Promise<Array<PredictionModel>>;
    getRecentEvents(limit: bigint): Promise<Array<DisasterEvent>>;
    getRiskAssessment(): Promise<RiskAssessment | null>;
    resolveAlert(id: bigint): Promise<void>;
}
