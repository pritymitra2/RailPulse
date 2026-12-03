-- Railway Tracking and Arrival Time Prediction System
-- Database Schema (SQLite)

PRAGMA foreign_keys = ON;

-- 1. Users
CREATE TABLE IF NOT EXISTS Users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  preferred_location TEXT NOT NULL DEFAULT '',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  role TEXT NOT NULL DEFAULT 'passenger' CHECK (role IN ('passenger', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Stations
CREATE TABLE IF NOT EXISTS Stations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  zone TEXT NOT NULL DEFAULT 'ER',
  platforms INTEGER NOT NULL DEFAULT 4,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Trains
CREATE TABLE IF NOT EXISTS Trains (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_number TEXT NOT NULL UNIQUE,
  train_name TEXT NOT NULL,
  train_type TEXT NOT NULL DEFAULT 'Express',
  source_station_id INTEGER NOT NULL,
  destination_station_id INTEGER NOT NULL,
  average_speed_kmph REAL NOT NULL DEFAULT 65,
  runs_on TEXT NOT NULL DEFAULT 'Daily',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (source_station_id) REFERENCES Stations(id) ON DELETE RESTRICT,
  FOREIGN KEY (destination_station_id) REFERENCES Stations(id) ON DELETE RESTRICT
);

-- 4. Routes (ordered stops for each train)
CREATE TABLE IF NOT EXISTS Routes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL,
  station_id INTEGER NOT NULL,
  stop_order INTEGER NOT NULL,
  distance_from_source_km REAL NOT NULL DEFAULT 0,
  platform_number TEXT DEFAULT '1',
  halt_minutes INTEGER NOT NULL DEFAULT 2,
  UNIQUE(train_id, stop_order),
  UNIQUE(train_id, station_id),
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE CASCADE,
  FOREIGN KEY (station_id) REFERENCES Stations(id) ON DELETE CASCADE
);

-- 5. Schedules (scheduled arrival/departure per route stop)
CREATE TABLE IF NOT EXISTS Schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL,
  station_id INTEGER NOT NULL,
  stop_order INTEGER NOT NULL,
  scheduled_arrival TEXT,
  scheduled_departure TEXT,
  day_offset INTEGER NOT NULL DEFAULT 0,
  UNIQUE(train_id, station_id),
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE CASCADE,
  FOREIGN KEY (station_id) REFERENCES Stations(id) ON DELETE CASCADE
);

-- 6. TrackingRecords (one unique live status record per tracked train)
CREATE TABLE IF NOT EXISTS TrackingRecords (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL UNIQUE,
  current_latitude REAL NOT NULL,
  current_longitude REAL NOT NULL,
  current_speed_kmph REAL NOT NULL DEFAULT 0,
  delay_minutes INTEGER NOT NULL DEFAULT 0,
  running_status TEXT NOT NULL DEFAULT 'On Time' CHECK (running_status IN ('On Time', 'Delayed', 'Cancelled', 'Not Started', 'Arrived')),
  current_station_id INTEGER,
  previous_station_id INTEGER,
  next_station_id INTEGER,
  distance_covered_km REAL NOT NULL DEFAULT 0,
  progress_fraction REAL NOT NULL DEFAULT 0,
  data_source TEXT NOT NULL DEFAULT 'SIMULATOR',
  is_valid INTEGER NOT NULL DEFAULT 1,
  last_updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE CASCADE,
  FOREIGN KEY (current_station_id) REFERENCES Stations(id) ON DELETE SET NULL,
  FOREIGN KEY (previous_station_id) REFERENCES Stations(id) ON DELETE SET NULL,
  FOREIGN KEY (next_station_id) REFERENCES Stations(id) ON DELETE SET NULL
);

-- 7. Notifications (subscriptions + generated alerts with delivery status)
CREATE TABLE IF NOT EXISTS Notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  train_id INTEGER NOT NULL,
  station_id INTEGER,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('train_delayed', 'approaching_station', 'reached_station', 'platform_change', 'cancellation')),
  threshold_minutes INTEGER NOT NULL DEFAULT 10,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK (delivery_status IN ('Pending', 'Sent', 'Failed')),
  is_subscription INTEGER NOT NULL DEFAULT 1,
  is_triggered INTEGER NOT NULL DEFAULT 0,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  triggered_at TEXT,
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE CASCADE,
  FOREIGN KEY (station_id) REFERENCES Stations(id) ON DELETE SET NULL
);

-- 8. Feedback
CREATE TABLE IF NOT EXISTS Feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  train_id INTEGER,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE SET NULL
);

-- Supporting tables for Passenger Dashboard (favorites & recent searches)
CREATE TABLE IF NOT EXISTS UserFavorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  train_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, train_id),
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE,
  FOREIGN KEY (train_id) REFERENCES Trains(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS RecentSearches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  query TEXT NOT NULL,
  searched_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES Users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_trains_number ON Trains(train_number);
CREATE INDEX IF NOT EXISTS idx_stations_code ON Stations(code);
CREATE INDEX IF NOT EXISTS idx_routes_train ON Routes(train_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_schedules_train ON Schedules(train_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON Notifications(user_id, is_read);
