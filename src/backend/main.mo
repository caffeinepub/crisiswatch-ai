import Array "mo:core/Array";
import Float "mo:core/Float";
import List "mo:core/List";
import Map "mo:core/Map";
import Int "mo:core/Int";
import Iter "mo:core/Iter";
import Nat "mo:core/Nat";
import Runtime "mo:core/Runtime";
import Order "mo:core/Order";

actor {
  type DisasterType = {
    #earthquake;
    #flood;
    #hurricane;
    #wildfire;
    #tornado;
  };

  type Severity = {
    #low;
    #medium;
    #high;
    #severe;
  };

  type DisasterStatus = {
    #active;
    #resolved;
    #monitoring;
  };

  type PredictionStatus = {
    #running;
    #idle;
    #error;
  };

  type DisasterEvent = {
    id : Nat;
    disasterType : DisasterType;
    location : Text;
    country : Text;
    latitude : Float;
    longitude : Float;
    magnitude : Float;
    severity : Severity;
    timestamp : Int;
    description : Text;
    status : DisasterStatus;
  };

  type Alert = {
    id : Nat;
    disasterType : DisasterType;
    location : Text;
    country : Text;
    severity : Severity;
    title : Text;
    description : Text;
    timestamp : Int;
    status : {
      #active;
      #resolved;
    };
  };

  type RiskAssessment = {
    globalRiskScore : Float;
    riskLevel : Severity;
    earthquakeRisk : Float;
    floodRisk : Float;
    hurricaneRisk : Float;
    wildfireRisk : Float;
    tornadoRisk : Float;
    lastUpdated : Int;
  };

  type HistoricalDataPoint = {
    period : Text;
    disasterType : DisasterType;
    value : Float;
    timestamp : Int;
  };

  type PredictionModel = {
    id : Nat;
    name : Text;
    disasterType : DisasterType;
    accuracy : Float;
    lastRun : Int;
    status : PredictionStatus;
    predictedEvents : Nat;
  };

  module DisasterEvent {
    public func compare(event1 : DisasterEvent, event2 : DisasterEvent) : Order.Order {
      Nat.compare(event1.id, event2.id);
    };

    public func compareByTimestamp(event1 : DisasterEvent, event2 : DisasterEvent) : Order.Order {
      Int.compare(event2.timestamp, event1.timestamp); // Descending order
    };
  };

  module Alert {
    public func compare(alert1 : Alert, alert2 : Alert) : Order.Order {
      Nat.compare(alert1.id, alert2.id);
    };
  };

  let disasterEvents = Map.empty<Nat, DisasterEvent>();
  let alerts = Map.empty<Nat, Alert>();
  var riskAssessment : ?RiskAssessment = null;
  let historicalData = List.empty<HistoricalDataPoint>();
  let predictionModels = Map.empty<Nat, PredictionModel>();

  var eventIdCounter = 1;
  var alertIdCounter = 1;
  var predictionModelIdCounter = 1;

  // Initialize with sample data
  system func preupgrade() {};
  system func postupgrade() {
    // Seed disaster events
    let sampleEvents = [
      {
        id = 1;
        disasterType = #earthquake;
        location = "San Francisco";
        country = "USA";
        latitude = 37.7749;
        longitude = -122.4194;
        magnitude = 6.8;
        severity = #high;
        timestamp = 1700000000;
        description = "Major earthquake in the Bay Area.";
        status = #active;
      },
      {
        id = 2;
        disasterType = #flood;
        location = "Jakarta";
        country = "Indonesia";
        latitude = -6.2088;
        longitude = 106.8456;
        magnitude = 8.0;
        severity = #medium;
        timestamp = 1690000000;
        description = "Seasonal flooding in Jakarta.";
        status = #resolved;
      },
      {
        id = 3;
        disasterType = #hurricane;
        location = "Miami";
        country = "USA";
        latitude = 25.7617;
        longitude = -80.1918;
        magnitude = 9.5;
        severity = #severe;
        timestamp = 1710000000;
        description = "Category 5 hurricane hitting Miami.";
        status = #monitoring;
      },
      {
        id = 4;
        disasterType = #wildfire;
        location = "Sydney";
        country = "Australia";
        latitude = -33.8688;
        longitude = 151.2093;
        magnitude = 7.2;
        severity = #high;
        timestamp = 1685000000;
        description = "Large bushfire near Sydney.";
        status = #active;
      },
      {
        id = 5;
        disasterType = #tornado;
        location = "Oklahoma City";
        country = "USA";
        latitude = 35.4676;
        longitude = -97.5164;
        magnitude = 6.0;
        severity = #medium;
        timestamp = 1675000000;
        description = "Tornado warning in Oklahoma.";
        status = #monitoring;
      },
      {
        id = 6;
        disasterType = #earthquake;
        location = "Tokyo";
        country = "Japan";
        latitude = 35.6895;
        longitude = 139.6917;
        magnitude = 5.8;
        severity = #medium;
        timestamp = 1695000000;
        description = "Moderate earthquake in Tokyo.";
        status = #resolved;
      },
      {
        id = 7;
        disasterType = #flood;
        location = "Venice";
        country = "Italy";
        latitude = 45.4408;
        longitude = 12.3155;
        magnitude = 7.5;
        severity = #high;
        timestamp = 1715000000;
        description = "Flooding in Venice canals.";
        status = #active;
      },
      {
        id = 8;
        disasterType = #hurricane;
        location = "Havana";
        country = "Cuba";
        latitude = 23.1136;
        longitude = -82.3666;
        magnitude = 8.7;
        severity = #severe;
        timestamp = 1680000000;
        description = "Category 4 hurricane approaching Cuba.";
        status = #monitoring;
      },
      {
        id = 9;
        disasterType = #wildfire;
        location = "California";
        country = "USA";
        latitude = 36.7783;
        longitude = -119.4179;
        magnitude = 9.0;
        severity = #severe;
        timestamp = 1705000000;
        description = "Massive wildfire in California.";
        status = #active;
      },
      {
        id = 10;
        disasterType = #tornado;
        location = "Dallas";
        country = "USA";
        latitude = 32.7767;
        longitude = -96.7970;
        magnitude = 5.5;
        severity = #medium;
        timestamp = 1698000000;
        description = "Tornado spotted near Dallas.";
        status = #resolved;
      },
    ];

    sampleEvents.forEach(func(event) { disasterEvents.add(event.id, event) });
    eventIdCounter := 11;

    // Seed alerts
    let sampleAlerts = [
      {
        id = 1;
        disasterType = #earthquake;
        location = "San Francisco";
        country = "USA";
        severity = #high;
        title = "Earthquake Warning";
        description = "Strong earthquake detected in San Francisco.";
        timestamp = 1700000000;
        status = #active;
      },
      {
        id = 2;
        disasterType = #flood;
        location = "Venice";
        country = "Italy";
        severity = #high;
        title = "Flood Warning";
        description = "Severe flooding expected in Venice.";
        timestamp = 1715000000;
        status = #active;
      },
      {
        id = 3;
        disasterType = #wildfire;
        location = "California";
        country = "USA";
        severity = #severe;
        title = "Wildfire Alert";
        description = "Wildfire spreading rapidly in California.";
        timestamp = 1705000000;
        status = #active;
      },
      {
        id = 4;
        disasterType = #hurricane;
        location = "Miami";
        country = "USA";
        severity = #severe;
        title = "Hurricane Warning";
        description = "Category 5 hurricane approaching Miami.";
        timestamp = 1710000000;
        status = #active;
      },
      {
        id = 5;
        disasterType = #tornado;
        location = "Oklahoma City";
        country = "USA";
        severity = #medium;
        title = "Tornado Watch";
        description = "Tornado activity detected near Oklahoma City.";
        timestamp = 1675000000;
        status = #active;
      },
    ];

    sampleAlerts.forEach(func(alert) { alerts.add(alert.id, alert) });
    alertIdCounter := 6;

    // Seed risk assessment
    let sampleRiskAssessment : RiskAssessment = {
      globalRiskScore = 7.8;
      riskLevel = #high;
      earthquakeRisk = 65.2;
      floodRisk = 72.5;
      hurricaneRisk = 81.0;
      wildfireRisk = 78.3;
      tornadoRisk = 58.9;
      lastUpdated = 1716000000;
    };
    riskAssessment := ?sampleRiskAssessment;

    // Seed historical data
    let months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let disasterTypes = [#earthquake, #flood, #hurricane, #wildfire, #tornado];

    let year = 2023;
    for (i in months.keys()) {
      for (disasterType in disasterTypes.values()) {
        let dataPoint : HistoricalDataPoint = {
          period = months[i] # " " # year.toText();
          disasterType;
          value = 5.0 + i.toFloat() * 2.0;
          timestamp = 1700000000 + i * 2592000;
        };
        historicalData.add(dataPoint);
      };
    };

    // Seed prediction models
    let sampleModels = [
      {
        id = 1;
        name = "Earthquake Predictor v1.0";
        disasterType = #earthquake;
        accuracy = 85.5;
        lastRun = 1716000000;
        status = #running;
        predictedEvents = 120;
      },
      {
        id = 2;
        name = "Flood Risk Analyzer";
        disasterType = #flood;
        accuracy = 78.2;
        lastRun = 1715000000;
        status = #idle;
        predictedEvents = 98;
      },
      {
        id = 3;
        name = "Hurricane Forecaster";
        disasterType = #hurricane;
        accuracy = 92.1;
        lastRun = 1714000000;
        status = #running;
        predictedEvents = 150;
      },
      {
        id = 4;
        name = "Wildfire Predictor";
        disasterType = #wildfire;
        accuracy = 80.0;
        lastRun = 1713000000;
        status = #error;
        predictedEvents = 110;
      },
    ];

    sampleModels.forEach(func(model) { predictionModels.add(model.id, model) });
    predictionModelIdCounter := 5;
  };

  // API Functions

  public query ({ caller }) func getAlerts() : async [Alert] {
    alerts.values().toArray().sort();
  };

  public query ({ caller }) func getRecentEvents(limit : Nat) : async [DisasterEvent] {
    let sortedEvents = disasterEvents.values().toArray().sort(DisasterEvent.compareByTimestamp);
    let count = Nat.min(limit, sortedEvents.size());
    sortedEvents.sliceToArray(0, count);
  };

  public query ({ caller }) func getRiskAssessment() : async ?RiskAssessment {
    riskAssessment;
  };

  public query ({ caller }) func getHistoricalData(disasterType : DisasterType, period : Text) : async [HistoricalDataPoint] {
    historicalData.filter(
      func(data) {
        data.disasterType == disasterType;
      }
    ).toArray();
  };

  public query ({ caller }) func getPredictionModels() : async [PredictionModel] {
    predictionModels.values().toArray();
  };

  public query ({ caller }) func getAllEvents() : async [DisasterEvent] {
    disasterEvents.values().toArray().sort();
  };

  public shared ({ caller }) func resolveAlert(id : Nat) : async () {
    switch (alerts.get(id)) {
      case (null) { Runtime.trap("Alert not found") };
      case (?alert) {
        let updatedAlert : Alert = {
          id = alert.id;
          disasterType = alert.disasterType;
          location = alert.location;
          country = alert.country;
          severity = alert.severity;
          title = alert.title;
          description = alert.description;
          timestamp = alert.timestamp;
          status = #resolved;
        };
        alerts.add(id, updatedAlert);
      };
    };
  };

  public shared ({ caller }) func addEvent(event : DisasterEvent) : async () {
    let newEvent : DisasterEvent = {
      event with
      id = eventIdCounter;
    };
    disasterEvents.add(eventIdCounter, newEvent);
    eventIdCounter += 1;
  };
};
