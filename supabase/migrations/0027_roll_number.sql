-- Roll number / student ID — expected everywhere in Indian coaching/school
-- software per market research, trivial to add: one nullable column.
alter table customers add column roll_number text;
