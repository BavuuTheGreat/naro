-- Dev/test seed only (Flyway location db/dev, loaded under profile dev). Fake people, fake cases.
INSERT INTO users (user_id, display_name, roles, worker_id) VALUES
  ('so.bat',    'Safety Officer Bat',  '{safety_officer}', NULL),
  ('sup.tuya',  'Supervisor Tuya',     '{supervisor}',     NULL),
  ('ops.ganaa', 'Ops Manager Ganaa',   '{ops_manager}',    NULL),
  ('ca.oyun',   'Case Approver Oyun',  '{case_approver}',  NULL),
  ('rev.bold',  'Reviewer Bold',       '{reviewer}',       NULL),
  ('adm.naro',  'Admin Naro',          '{admin}',          NULL),
  ('w.0001',    'Worker 0001',         '{worker}',         'W-0001'),
  ('w.0002',    'Worker 0002',         '{worker}',         'W-0002'),
  ('w.0003',    'Worker 0003',         '{worker}',         'W-0003'),
  ('sup.w2',    'Supervisor Worker 2', '{supervisor,worker}', 'W-0002');

INSERT INTO cases (case_id, purpose, title, requested_by, approved_by, status, expires_at) VALUES
  ('CASE-0001', 'incident_investigation', 'Approved dev case', 'so.bat', 'ca.oyun', 'APPROVED', '2099-01-01T00:00:00Z'),
  ('CASE-0002', 'incident_investigation', 'Closed dev case',   'so.bat', 'ca.oyun', 'CLOSED',   '2099-01-01T00:00:00Z'),
  ('CASE-0003', 'incident_investigation', 'Expired dev case',  'so.bat', 'ca.oyun', 'APPROVED', '2020-01-01T00:00:00Z');
