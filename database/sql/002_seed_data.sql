-- Cambodian intercity sample reference data.
-- All records are clearly sample/demo data and can be replaced with company data.
INSERT INTO network.stations
(station_code, station_name, province, address, latitude, longitude, location)
VALUES
('PPH','Phnom Penh Central Terminal','Phnom Penh','Sample central bus terminal',11.5564,104.9282,
 ST_SetSRID(ST_MakePoint(104.9282,11.5564),4326)::geography),
('SRP','Siem Reap Bus Terminal','Siem Reap','Sample intercity terminal',13.3671,103.8448,
 ST_SetSRID(ST_MakePoint(103.8448,13.3671),4326)::geography),
('BTB','Battambang Bus Terminal','Battambang','Sample intercity terminal',13.0957,103.2022,
 ST_SetSRID(ST_MakePoint(103.2022,13.0957),4326)::geography),
('KPT','Kampot Bus Terminal','Kampot','Sample intercity terminal',10.6104,104.1810,
 ST_SetSRID(ST_MakePoint(104.1810,10.6104),4326)::geography),
('KOS','Sihanoukville Bus Terminal','Preah Sihanouk','Sample intercity terminal',10.6250,103.5230,
 ST_SetSRID(ST_MakePoint(103.5230,10.6250),4326)::geography)
ON CONFLICT (station_code) DO NOTHING;

INSERT INTO fleet.bus_types(type_code,type_name,description,default_capacity) VALUES
('STD','Standard Coach','Standard intercity coach',45),
('VIP','VIP Coach','Premium intercity coach',28),
('SLP','Sleeper Coach','Sleeper configuration',36)
ON CONFLICT (type_code) DO NOTHING;

INSERT INTO network.routes
(route_code,route_name,origin_station_id,destination_station_id,distance_km,estimated_duration_minutes,base_fare,currency)
SELECT 'PPH-SRP','Phnom Penh - Siem Reap',a.id,b.id,315,360,12.00,'USD'
FROM network.stations a, network.stations b
WHERE a.station_code='PPH' AND b.station_code='SRP'
ON CONFLICT (route_code) DO NOTHING;

INSERT INTO network.routes
(route_code,route_name,origin_station_id,destination_station_id,distance_km,estimated_duration_minutes,base_fare,currency)
SELECT 'PPH-BTB','Phnom Penh - Battambang',a.id,b.id,291,330,10.00,'USD'
FROM network.stations a, network.stations b
WHERE a.station_code='PPH' AND b.station_code='BTB'
ON CONFLICT (route_code) DO NOTHING;

INSERT INTO network.routes
(route_code,route_name,origin_station_id,destination_station_id,distance_km,estimated_duration_minutes,base_fare,currency)
SELECT 'PPH-KPT','Phnom Penh - Kampot',a.id,b.id,150,180,8.00,'USD'
FROM network.stations a, network.stations b
WHERE a.station_code='PPH' AND b.station_code='KPT'
ON CONFLICT (route_code) DO NOTHING;

INSERT INTO network.routes
(route_code,route_name,origin_station_id,destination_station_id,distance_km,estimated_duration_minutes,base_fare,currency)
SELECT 'PPH-KOS','Phnom Penh - Sihanoukville',a.id,b.id,230,240,10.00,'USD'
FROM network.stations a, network.stations b
WHERE a.station_code='PPH' AND b.station_code='KOS'
ON CONFLICT (route_code) DO NOTHING;

INSERT INTO finance.expense_categories(category_code,category_name) VALUES
('FUEL','Fuel'),
('TOLL','Toll and road fees'),
('REPAIR','Repair and maintenance'),
('SALARY','Staff salary'),
('INSURANCE','Insurance'),
('OTHER','Other operating expense')
ON CONFLICT (category_code) DO NOTHING;


-- Demo fleet inventory. Registration numbers are fictional placeholders.
INSERT INTO fleet.buses
(bus_code,registration_number,bus_type_id,manufacturer,model,seating_capacity,fuel_type,status)
SELECT 'BMP-BUS-001','DEMO-PP-001',id,'Toyota','Coaster',28,'DIESEL','AVAILABLE'
FROM fleet.bus_types WHERE type_code='VIP'
ON CONFLICT (bus_code) DO NOTHING;

INSERT INTO fleet.buses
(bus_code,registration_number,bus_type_id,manufacturer,model,seating_capacity,fuel_type,status)
SELECT 'BMP-BUS-002','DEMO-PP-002',id,'Hyundai','Universe',45,'DIESEL','AVAILABLE'
FROM fleet.bus_types WHERE type_code='STD'
ON CONFLICT (bus_code) DO NOTHING;

INSERT INTO fleet.buses
(bus_code,registration_number,bus_type_id,manufacturer,model,seating_capacity,fuel_type,status)
SELECT 'BMP-BUS-003','DEMO-PP-003',id,'Hyundai','County',25,'DIESEL','AVAILABLE'
FROM fleet.bus_types WHERE type_code='STD'
ON CONFLICT (bus_code) DO NOTHING;

-- Generate sample seat inventory for demo buses.
INSERT INTO fleet.bus_seats(bus_id,seat_number,seat_type)
SELECT b.id, 'S' || gs.n,
       CASE WHEN b.bus_code='BMP-BUS-001' THEN 'VIP' ELSE 'STANDARD' END
FROM fleet.buses b
CROSS JOIN LATERAL generate_series(1,b.seating_capacity) AS gs(n)
WHERE b.bus_code IN ('BMP-BUS-001','BMP-BUS-002','BMP-BUS-003')
ON CONFLICT (bus_id,seat_number) DO NOTHING;

-- Route stop sequences for direct routes.
INSERT INTO network.route_stops(route_id,station_id,stop_sequence,departure_offset_minutes)
SELECT r.id, r.origin_station_id, 1, 0
FROM network.routes r
ON CONFLICT (route_id,stop_sequence) DO NOTHING;

INSERT INTO network.route_stops(route_id,station_id,stop_sequence,arrival_offset_minutes)
SELECT r.id, r.destination_station_id, 2, r.estimated_duration_minutes
FROM network.routes r
ON CONFLICT (route_id,stop_sequence) DO NOTHING;
