
CREATE TABLE user_roles (
                            id SERIAL PRIMARY KEY,
                            role_name VARCHAR(10) NOT NULL
);

CREATE TABLE sections (
                          id SERIAL PRIMARY KEY,
                          system_shortcut VARCHAR(10) NOT NULL,
                          system_name VARCHAR(50) NOT NULL
);

CREATE TABLE users (
                       id SERIAL PRIMARY KEY,
                       user_name VARCHAR(50) NOT NULL,
                       user_identification INTEGER NOT NULL,
                       email VARCHAR(100) NOT NULL,
                       password VARCHAR(255) NOT NULL,
                       role INT REFERENCES user_roles(id) DEFAULT 1,
                       sections INT REFERENCES sections(id),
                       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE models (
                        id SERIAL PRIMARY KEY,
                        model_code VARCHAR(10) NOT NULL,
                        model_slug VARCHAR(20) NOT NULL,
                        model_name VARCHAR(20) NOT NULL,
                        public_name VARCHAR(30) NOT NULL,
                        max_options INT NOT NULL,
                        model_enabled BOOLEAN NOT NULL
);

CREATE TABLE end_item_list (
                               id SERIAL PRIMARY KEY,
                               model_id INT NOT NULL REFERENCES models(id),
                               part_number VARCHAR(15) NOT NULL,
                               part_name VARCHAR(50) NOT NULL,
                               upg_id INT REFERENCES upg_list(id),
                               tightening_part BOOLEAN NOT NULL,
                               item_option VARCHAR(20),
                               item_note VARCHAR(200),
                               total_qty INT NOT NULL,
                               system VARCHAR(3) NOT NULL,
                               keep_open BOOLEAN NOT NULL,
                               install_drawing VARCHAR(20)
);

CREATE TABLE upg_list (
                          id SERIAL PRIMARY KEY,
                          upg_no VARCHAR(20) NOT NULL,
                          upg_name VARCHAR(120) NOT NULL,
                          model_id INT NOT NULL REFERENCES models(id)
);

CREATE TABLE option_types (
                              id SERIAL PRIMARY KEY,
                              option_type_name VARCHAR(150) NOT NULL,
                              option_order INT NOT NULL,
                              option_type_ratio NUMERIC(5,4),
                              model_id INT NOT NULL REFERENCES models(id),
                              option_1 BOOLEAN DEFAULT FALSE,
                              option_2 BOOLEAN DEFAULT FALSE,
                              option_3 BOOLEAN DEFAULT FALSE,
                              option_4 BOOLEAN DEFAULT FALSE,
                              option_5 BOOLEAN DEFAULT FALSE,
                              option_6 BOOLEAN DEFAULT FALSE,
                              option_7 BOOLEAN DEFAULT FALSE,
                              option_8 BOOLEAN DEFAULT FALSE,
                              option_9 BOOLEAN DEFAULT FALSE,
                              option_10 BOOLEAN DEFAULT FALSE,
                              option_11 BOOLEAN DEFAULT FALSE,
                              option_12 BOOLEAN DEFAULT FALSE,
                              option_13 BOOLEAN DEFAULT FALSE,
                              option_14 BOOLEAN DEFAULT FALSE,
                              option_15 BOOLEAN DEFAULT FALSE,
                              option_16 BOOLEAN DEFAULT FALSE,
                              option_17 BOOLEAN DEFAULT FALSE,
                              option_18 BOOLEAN DEFAULT FALSE,
                              option_19 BOOLEAN DEFAULT FALSE,
                              option_20 BOOLEAN DEFAULT FALSE,
                              option_21 BOOLEAN DEFAULT FALSE,
                              option_22 BOOLEAN DEFAULT FALSE,
                              option_23 BOOLEAN DEFAULT FALSE,
                              option_24 BOOLEAN DEFAULT FALSE,
                              option_25 BOOLEAN DEFAULT FALSE,
                              option_26 BOOLEAN DEFAULT FALSE,
                              option_27 BOOLEAN DEFAULT FALSE,
                              option_28 BOOLEAN DEFAULT FALSE,
                              option_29 BOOLEAN DEFAULT FALSE,
                              option_30 BOOLEAN DEFAULT FALSE,
                              option_31 BOOLEAN DEFAULT FALSE,
                              option_32 BOOLEAN DEFAULT FALSE,
                              option_33 BOOLEAN DEFAULT FALSE,
                              option_34 BOOLEAN DEFAULT FALSE,
                              option_35 BOOLEAN DEFAULT FALSE,
                              option_36 BOOLEAN DEFAULT FALSE,
                              option_37 BOOLEAN DEFAULT FALSE,
                              option_38 BOOLEAN DEFAULT FALSE,
                              option_39 BOOLEAN DEFAULT FALSE,
                              option_40 BOOLEAN DEFAULT FALSE,
                              option_41 BOOLEAN DEFAULT FALSE,
                              option_42 BOOLEAN DEFAULT FALSE,
                              option_43 BOOLEAN DEFAULT FALSE,
                              option_44 BOOLEAN DEFAULT FALSE,
                              option_45 BOOLEAN DEFAULT FALSE,
                              option_46 BOOLEAN DEFAULT FALSE,
                              option_47 BOOLEAN DEFAULT FALSE,
                              option_48 BOOLEAN DEFAULT FALSE,
                              option_49 BOOLEAN DEFAULT FALSE,
                              option_50 BOOLEAN DEFAULT FALSE
);

CREATE TABLE aps_records (
                             id SERIAL PRIMARY KEY,
                             aps_no VARCHAR(20) NOT NULL,
                             aps_name VARCHAR(120) NOT NULL,
                             system VARCHAR(5) NOT NULL,
                             time NUMERIC(5,3) NOT NULL,
                             aps_location VARCHAR(500),
                             pe_confirmation BOOLEAN NOT NULL,
                             me_confirmation BOOLEAN NOT NULL,
                             tightening BOOLEAN,
                             ratio_id INT NOT NULL REFERENCES option_types(id),
                             model_id INT NOT NULL REFERENCES models (id),
                             upg_id INT NOT NULL REFERENCES upg_list(id),
                             is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE tightening_no_aps (
                                   id SERIAL PRIMARY KEY,
                                   equipment_name VARCHAR(20) NOT NULL,
                                   station INTEGER,
                                   side VARCHAR(3)
);

CREATE TABLE tightening_connection (
                                       id SERIAL PRIMARY KEY,
                                       aps_id INTEGER REFERENCES aps_records(id),
                                       no_aps_id INTEGER REFERENCES tightening_no_aps(id),
                                       model_id INTEGER REFERENCES models(id),
                                       end_item_id INTEGER REFERENCES end_item_list(id),
                                       end_item_qty INTEGER,
                                       torque_min NUMERIC(6,3),
                                       torque_max NUMERIC(6,3),
                                       pre_tightening BOOLEAN DEFAULT FALSE,
                                       last_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                       system VARCHAR(3),
                                       tightening_target NUMERIC(6,3),
                                       updated_by INTEGER REFERENCES users(id),
                                       tightening_job_name VARCHAR(100),
                                       untighten BOOLEAN DEFAULT FALSE,
                                       tightening_note VARCHAR(200)
);


