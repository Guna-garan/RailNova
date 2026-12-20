-- Prototype reference data. Station codes and names are real; trains, timings, seat counts and fares are
-- PROTOTYPE SAMPLE DATA and must never be presented as official railway information.

CREATE TABLE train_classes (
  train_id        UUID NOT NULL REFERENCES trains(id) ON DELETE CASCADE,
  travel_class_id UUID NOT NULL REFERENCES travel_classes(id),
  seats           INT NOT NULL CHECK (seats > 0),
  PRIMARY KEY (train_id, travel_class_id)
);

INSERT INTO travel_classes (code, name, fare_per_km, reservation_fee) VALUES
 ('2S','Second Sitting',0.30,15),
 ('SL','Sleeper',0.45,20),
 ('CC','AC Chair Car',1.00,40),
 ('3A','AC 3 Tier',1.15,40),
 ('2A','AC 2 Tier',1.65,50),
 ('1A','AC First Class',2.80,60);

INSERT INTO stations (code, name, state, latitude, longitude) VALUES
 ('MAS','Chennai Central','Tamil Nadu',13.0827,80.2757),
 ('MS','Chennai Egmore','Tamil Nadu',13.0732,80.2609),
 ('TBM','Tambaram','Tamil Nadu',12.9249,80.1182),
 ('VM','Villupuram Junction','Tamil Nadu',11.9390,79.4934),
 ('TPJ','Tiruchirappalli Junction','Tamil Nadu',10.8050,78.6856),
 ('DG','Dindigul Junction','Tamil Nadu',10.3624,77.9695),
 ('MDU','Madurai Junction','Tamil Nadu',9.9195,78.1193),
 ('TEN','Tirunelveli Junction','Tamil Nadu',8.7139,77.7567),
 ('CAPE','Kanniyakumari','Tamil Nadu',8.0883,77.5385),
 ('KPD','Katpadi Junction','Tamil Nadu',12.9714,79.1456),
 ('SA','Salem Junction','Tamil Nadu',11.6643,78.1460),
 ('ED','Erode Junction','Tamil Nadu',11.3410,77.7172),
 ('CBE','Coimbatore Junction','Tamil Nadu',11.0010,76.9660),
 ('SBC','KSR Bengaluru City','Karnataka',12.9780,77.5700);

INSERT INTO trains (number, name, train_type) VALUES
 ('RN001','Chennai Madurai Day Express','Express'),
 ('RN002','Madurai Chennai Day Express','Express'),
 ('RN003','Chennai Coimbatore Express','Express'),
 ('RN004','Coimbatore Chennai Express','Express'),
 ('RN005','Chennai Kanniyakumari Night Express','Superfast'),
 ('RN006','Bengaluru Chennai Express','Express'),
 ('RN007','Chennai Bengaluru Express','Express'),
 ('RN008','Kanniyakumari Chennai Night Express','Superfast');

INSERT INTO routes (train_id, name) SELECT id, name FROM trains;

WITH rs(train_no, stop_order, station_code, arr, dep, day_offset, dist) AS (VALUES
 ('RN001',1,'MS',NULL::time,'06:10'::time,0,0),
 ('RN001',2,'TBM','06:38','06:40',0,27),
 ('RN001',3,'VM','08:25','08:27',0,160),
 ('RN001',4,'TPJ','10:45','10:50',0,337),
 ('RN001',5,'DG','12:20','12:22',0,420),
 ('RN001',6,'MDU','13:40',NULL,0,497),
 ('RN002',1,'MDU',NULL,'14:30',0,0),
 ('RN002',2,'DG','15:35','15:37',0,77),
 ('RN002',3,'TPJ','17:05','17:10',0,160),
 ('RN002',4,'VM','19:20','19:22',0,337),
 ('RN002',5,'TBM','21:25','21:27',0,470),
 ('RN002',6,'MS','22:05',NULL,0,497),
 ('RN003',1,'MAS',NULL,'07:15',0,0),
 ('RN003',2,'KPD','09:12','09:14',0,127),
 ('RN003',3,'SA','12:55','13:00',0,335),
 ('RN003',4,'ED','14:05','14:08',0,393),
 ('RN003',5,'CBE','16:05',NULL,0,495),
 ('RN004',1,'CBE',NULL,'06:00',0,0),
 ('RN004',2,'ED','07:55','07:58',0,102),
 ('RN004',3,'SA','09:00','09:05',0,160),
 ('RN004',4,'KPD','12:40','12:42',0,368),
 ('RN004',5,'MAS','14:50',NULL,0,495),
 ('RN005',1,'MS',NULL,'19:30',0,0),
 ('RN005',2,'TBM','19:58','20:00',0,27),
 ('RN005',3,'VM','21:50','21:52',0,160),
 ('RN005',4,'TPJ','00:10','00:15',1,337),
 ('RN005',5,'DG','01:55','01:57',1,420),
 ('RN005',6,'MDU','03:10','03:15',1,497),
 ('RN005',7,'TEN','06:10','06:15',1,760),
 ('RN005',8,'CAPE','08:30',NULL,1,870),
 ('RN006',1,'SBC',NULL,'06:00',0,0),
 ('RN006',2,'KPD','09:15','09:17',0,215),
 ('RN006',3,'MAS','11:30',NULL,0,358),
 ('RN007',1,'MAS',NULL,'15:30',0,0),
 ('RN007',2,'KPD','17:45','17:47',0,127),
 ('RN007',3,'SBC','21:40',NULL,0,358),
 ('RN008',1,'CAPE',NULL,'17:00',0,0),
 ('RN008',2,'TEN','19:15','19:20',0,110),
 ('RN008',3,'MDU','22:20','22:25',0,373),
 ('RN008',4,'DG','23:40','23:42',0,450),
 ('RN008',5,'TPJ','01:25','01:30',1,533),
 ('RN008',6,'VM','04:05','04:07',1,710),
 ('RN008',7,'TBM','06:20','06:22',1,843),
 ('RN008',8,'MS','07:00',NULL,1,870)
)
INSERT INTO route_stations (route_id, station_id, stop_order, arrival_time, departure_time, day_offset, distance_km)
SELECT r.id, s.id, rs.stop_order, rs.arr, rs.dep, rs.day_offset, rs.dist
FROM rs
JOIN trains t ON t.number = rs.train_no
JOIN routes r ON r.train_id = t.id
JOIN stations s ON s.code = rs.station_code;

WITH tc(train_no, class_code, seats) AS (VALUES
 ('RN001','CC',70),('RN001','2S',150),('RN001','SL',108),
 ('RN002','CC',70),('RN002','2S',150),('RN002','SL',108),
 ('RN003','CC',70),('RN003','SL',108),('RN003','3A',64),('RN003','2A',48),
 ('RN004','CC',70),('RN004','SL',108),('RN004','3A',64),('RN004','2A',48),
 ('RN005','SL',216),('RN005','3A',128),('RN005','2A',96),('RN005','1A',18),
 ('RN008','SL',216),('RN008','3A',128),('RN008','2A',96),('RN008','1A',18),
 ('RN006','CC',80),('RN006','2S',160),
 ('RN007','CC',80),('RN007','2S',160)
)
INSERT INTO train_classes (train_id, travel_class_id, seats)
SELECT t.id, c.id, tc.seats FROM tc
JOIN trains t ON t.number = tc.train_no
JOIN travel_classes c ON c.code = tc.class_code;
