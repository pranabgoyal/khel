-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 02_seed_data.sql : Researched seed data (DML - INSERT)
-- ---------------------------------------------------------------------
-- Generated directly from Indian_Traditional_Games_DBMS_Data.xlsx so the
-- values match the workbook exactly. IDs are the workbook's stable seed IDs.
-- APP_USER, FAVORITE and REVIEW are intentionally left empty: they are
-- filled by real registrations or by the optional test script.
-- The whole load runs as ONE transaction: either every row loads or none.
-- =====================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- CATEGORY (7 rows)
INSERT INTO category (category_id, category_name, description) VALUES
    (1, 'Outdoor Game', 'Games documented as being played outdoors or on an open ground.'),
    (2, 'Indoor Game', 'Games commonly represented as indoor or tabletop play in the selected reference.'),
    (3, 'Board Game', 'Games played on a board or a drawn game layout.'),
    (4, 'Team Sport', 'Games described as team-based sports or contests.'),
    (5, 'Strategy Game', 'Games in which planning, blocking, capturing or movement strategy is central.'),
    (6, 'Children''s Game', 'Traditional games documented as commonly played by children.'),
    (7, 'Group Game', 'Games involving a group of players taking turns or competing together.');

-- REGION (20 rows)
INSERT INTO region (region_id, region_name, region_type, country) VALUES
    (1, 'Andhra Pradesh', 'State', 'India'),
    (2, 'Gujarat', 'State', 'India'),
    (3, 'Himachal Pradesh', 'State', 'India'),
    (4, 'Jharkhand', 'State', 'India'),
    (5, 'Karnataka', 'State', 'India'),
    (6, 'Kerala', 'State', 'India'),
    (7, 'Lakshadweep', 'UT', 'India'),
    (8, 'Madhya Pradesh', 'State', 'India'),
    (9, 'Maharashtra', 'State', 'India'),
    (10, 'Odisha', 'State', 'India'),
    (11, 'Punjab', 'State', 'India'),
    (12, 'Tamil Nadu', 'State', 'India'),
    (13, 'Telangana', 'State', 'India'),
    (14, 'Uttar Pradesh', 'State', 'India'),
    (15, 'Uttarakhand', 'State', 'India'),
    (16, 'West Bengal', 'State', 'India'),
    (17, 'Delhi', 'UT', 'India'),
    (18, 'Dadra and Nagar Haveli (source-era region)', 'Cultural Region', 'India'),
    (19, 'Pan-India', 'Cultural Region', 'India'),
    (20, 'Northern India', 'Cultural Region', 'India');

-- EQUIPMENT (23 rows)
INSERT INTO equipment (equipment_id, equipment_name, description, material) VALUES
    (9001, 'Blindfold cloth', 'A piece of cloth used to blindfold the denner.', 'Cloth'),
    (9002, 'Danda (long stick)', 'The longer stick used to flick and strike the gilli.', 'Material not specified in cited description'),
    (9003, 'Gilli (short tapered stick)', 'A short stick with tapered ends that is flicked into the air and struck.', 'Material not specified in cited description'),
    (9004, 'Marked Kabaddi court', 'A rectangular playing court divided into two halves by a centre line.', 'Marked ground / court surface'),
    (9005, 'Kho Kho court', 'A rectangular court described by D''Source as 29 metres by 16 metres.', 'Playing ground / court surface'),
    (9006, 'Kho Kho poles', 'Two poles positioned at either end of the central line.', 'Wood (as described in source)'),
    (9007, 'Flat stones (Lagori)', 'A stack of seven to eleven light, flat stones of varying sizes.', 'Stone'),
    (9008, 'Softball', 'A ball used to knock down the Lagori stone stack and tag players.', 'Ball; material not specified'),
    (9009, 'Marbles', 'Small marbles contributed by players; two per player in the documented circle version.', 'Material not specified'),
    (9010, 'Stapoo marker stone', 'A small flat stone thrown into numbered squares and collected while hopping.', 'Stone'),
    (9011, 'Stapoo grid markings', 'A numbered grid drawn on the ground with chalk or a stick in sand.', 'Chalk / ground marking'),
    (9012, 'Small cloth (Kokla Chappaki)', 'A small piece of cloth carried and dropped behind a seated player.', 'Cloth'),
    (9013, 'Pallankuzhi board', 'A rectangular board with two rows of seven pits in the documented common layout.', 'Wood or ground pits; local forms vary'),
    (9014, 'Sowing counters', 'Cowrie shells, seeds, small pebbles or similar counters used in the pits.', 'Cowrie shells / seeds / pebbles'),
    (9015, 'Adu Puli Attam board', 'A board with 23 intersection positions for tiger and goat movement.', 'Board material not specified'),
    (9016, 'Tiger pieces', 'Three pieces representing tigers in the documented version.', 'Playing pieces; material not specified'),
    (9017, 'Goat pieces', 'Fifteen pieces representing goats in the documented version.', 'Playing pieces; material not specified'),
    (9018, 'Chauka Bara 5×5 board', 'A square board of 25 cells used for the documented version.', 'Board material not specified'),
    (9019, 'Cowrie shells (movement)', 'Four cowrie shells thrown to determine pawn movement.', 'Cowrie shell'),
    (9020, 'Chauka Bara pawns', 'Four pawns per player in the documented 2–4 player version.', 'Playing pieces; material not specified'),
    (9021, 'Moksha Patam 10×10 board', 'A numbered board with 100 squares and printed snakes and ladders.', 'Board material not specified'),
    (9022, 'Single die', 'A die rolled to determine token movement.', 'Material not specified'),
    (9023, 'Playing tokens', 'Tokens that each player moves around the numbered board.', 'Playing pieces; material not specified');

-- SOURCE (16 rows)
INSERT INTO source (source_id, title, publisher, source_url, accessed_on) VALUES
    (1, 'Fit India School Week – Revised Circular 71/2019, Annexure A: Indigenous Games', 'Central Board of Secondary Education', 'https://cbseacademic.nic.in/web_material/Circulars/2019/71_Circular_2019.pdf', DATE '2026-11-18'),
    (2, 'Indian Games – Culture of Play: Types of Games', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/types-games', DATE '2026-11-18'),
    (3, 'Aankh Micholi', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/aankh-micholi', DATE '2026-11-18'),
    (4, 'Gilli Danda', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/gilli-danda', DATE '2026-11-18'),
    (5, 'Kabaddi', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/kabaddi', DATE '2026-11-18'),
    (6, 'Kho Kho', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/kho-kho', DATE '2026-11-18'),
    (7, 'Lagori', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/lagori', DATE '2026-11-18'),
    (8, 'Marbles', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/marbles', DATE '2026-11-18'),
    (9, 'Stapoo', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/stapoo', DATE '2026-11-18'),
    (10, 'Kokla Chappaki', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/outdoor-games/kokla-chappaki', DATE '2026-11-18'),
    (11, 'Pallankuzi', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/board-games/pallankuzi', DATE '2026-11-18'),
    (12, 'Adu Puli Attam', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/board-games/adu-puli-attam', DATE '2026-11-18'),
    (13, 'Chauka Bara', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/board-games/chauka-bara', DATE '2026-11-18'),
    (14, 'Moksha Patam', 'D''Source, IDC, IIT Bombay (Seema Periwal and Prof. Ravi Poovaiah)', 'https://www.dsource.in/resource/indian-games/board-games/moksha-patam', DATE '2026-11-18'),
    (15, 'Promotion of Rural and Indigenous/Tribal Games', 'Press Information Bureau, Ministry of Youth Affairs and Sports', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1845122&lang=2&reg=48', DATE '2026-11-18'),
    (16, 'Pallanguzhi – Ancient Indian Boardgames: Digital Documentation', 'Ancient Indian Boardgames Archive / Gautam Sen Memorial Boardgames Museum', 'https://www.indiaboardgamesarchive.in/omekas/s/ancientindianboardgames/item/6459', DATE '2026-11-18');

-- GAME (12 rows)
INSERT INTO game (game_id, game_name, description, origin_period, environment, min_players, duration_minutes, created_at) VALUES
    (1001, 'Aankh Micholi', 'A group outdoor game in which one player is blindfolded and tries to catch another player; other players move around and may make sounds to guide the denner.', NULL, 'Outdoor', NULL, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1002, 'Gilli Danda', 'An outdoor striking game played with a short tapered piece (gilli) and a longer stick (danda). A player flicks and strikes the gilli while opponents try to catch it.', NULL, 'Outdoor', 4, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1003, 'Kabaddi', 'A two-team contact sport in which a raider enters the opposing half, attempts to tag opponents and return to their half while sustaining a single breath; defenders try to stop the raider.', NULL, 'Outdoor', 14, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1004, 'Kho Kho', 'A traditional chasing-and-running team sport played on a rectangular court, with seated chasers, an active chaser and defenders who try to avoid being tagged.', NULL, 'Outdoor', 24, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1005, 'Lagori', 'A two-team outdoor game in which one team knocks down a stack of flat stones with a ball and attempts to rebuild it while the other team tries to hit players with the ball.', NULL, 'Outdoor', 6, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1006, 'Marbles', 'A traditional outdoor game with regional variants. In one documented version, players shoot marbles to knock other marbles out of a ground circle and keep those they dislodge.', NULL, 'Outdoor', NULL, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1007, 'Stapoo', 'A hopping game in which players toss a small flat stone into a numbered ground grid and hop through the grid in sequence. Grid patterns and rules vary by region.', NULL, 'Outdoor', NULL, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1008, 'Kokla Chappaki', 'A circle game documented in Punjab: a seeker carries a small cloth around seated players, drops it behind one player and runs as that player gives chase.', NULL, 'Outdoor', 2, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1009, 'Pallankuzhi', 'A two-player sowing board game played with rows of pits and counters such as shells, seeds or pebbles. Board layouts and rules vary regionally.', NULL, 'Both', 2, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1010, 'Adu Puli Attam', 'A South Indian two-player strategy board game in which three tigers attempt to capture goats while the goat side tries to block and immobilize the tigers.', NULL, 'Indoor', 2, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1011, 'Chauka Bara', 'A traditional 2–4 player race board game played on a 5×5 grid. Players use cowrie throws to move pawns along a path toward the centre; names and variants differ by region.', 'Historical use is described; exact period not stated in the cited source.', 'Indoor', 2, NULL, TIMESTAMP '2026-11-18 12:00:00'),
    (1012, 'Moksha Patam', 'An ancient Indian board game on which the modern Snakes and Ladders game is based. Players move tokens on a numbered board, climbing ladders and descending snakes.', 'Described as ancient; exact date not stated in the cited source.', 'Indoor', 2, NULL, TIMESTAMP '2026-11-18 12:00:00');

-- GAME_CATEGORY (35 rows)
INSERT INTO game_category (game_id, category_id) VALUES
    (1001, 1),
    (1001, 6),
    (1001, 7),
    (1002, 1),
    (1002, 6),
    (1002, 7),
    (1003, 1),
    (1003, 4),
    (1003, 7),
    (1004, 1),
    (1004, 4),
    (1004, 7),
    (1005, 1),
    (1005, 4),
    (1005, 6),
    (1005, 7),
    (1006, 1),
    (1006, 6),
    (1006, 7),
    (1007, 1),
    (1007, 6),
    (1008, 1),
    (1008, 6),
    (1008, 7),
    (1009, 2),
    (1009, 3),
    (1009, 5),
    (1010, 2),
    (1010, 3),
    (1010, 5),
    (1011, 2),
    (1011, 3),
    (1011, 5),
    (1012, 2),
    (1012, 3);

-- GAME_REGION (37 rows)
INSERT INTO game_region (game_id, region_id, association_type, cultural_notes) VALUES
    (1002, 2, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gilli Danda under Gujarat.'),
    (1002, 3, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gilli Danda under Himachal Pradesh.'),
    (1002, 8, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gilli Danda under Madhya Pradesh.'),
    (1002, 14, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gilli Danda under Uttar Pradesh.'),
    (1002, 11, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gulli/Gilli Danda under Punjab.'),
    (1002, 15, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gulli Danda under Uttarakhand.'),
    (1002, 17, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Gulli Danda under Delhi.'),
    (1002, 5, 'Regional name documented by D''Source', 'D''Source records Chinni Dandu as a Kannada name for Gilli Danda.'),
    (1002, 9, 'Regional name documented by D''Source', 'D''Source records Viti Dandu as a Marathi name for Gilli Danda.'),
    (1002, 16, 'Regional name documented by D''Source', 'D''Source records Danguli as a Bengali name for Gilli Danda.'),
    (1002, 1, 'Regional name documented by D''Source', 'D''Source records Gooti Billa as a Telugu name for Gilli Danda.'),
    (1002, 12, 'Regional name documented by D''Source', 'D''Source records Kitti Pul as a Tamil name for Gilli Danda.'),
    (1003, 1, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Kabbadi under Andhra Pradesh.'),
    (1003, 4, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Kabaddi under Jharkhand.'),
    (1003, 7, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Kabaddi under Lakshadweep.'),
    (1003, 18, 'Historical CBSE state-wise listing', 'The 2019 CBSE annexure lists Kabaddi under the then-separate Dadra and Nagar Haveli UT. This label is retained as a source-era region; the area is now part of Dadra and Nagar Haveli and Daman and Diu UT.'),
    (1003, 13, 'SAI/PIB documented promotion location', 'A 2017 PIB release lists Kabaddi, Telangana among the indigenous disciplines adopted by SAI for promotion.'),
    (1004, 9, 'CBSE state-wise list; origin described by D''Source', 'CBSE lists Kho Kho under Maharashtra. D''Source also describes Maharashtra as the game''s origin.'),
    (1004, 1, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Kho Kho under Andhra Pradesh.'),
    (1005, 8, 'Regional-name cross-reference', 'CBSE lists Sitholia under Madhya Pradesh; D''Source documents Sitoliya as a regional name for Lagori. This is recorded as a name/variant association, not a claim of exclusive origin.'),
    (1005, 19, 'Broad distribution documented by D''Source', 'D''Source describes Lagori/Pithoo as widely played in most parts of India; Pan-India is used as a broad distribution label, not an administrative unit.'),
    (1006, 9, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Marbles under Maharashtra.'),
    (1006, 10, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Marbles under Odisha.'),
    (1006, 19, 'Broad distribution documented by D''Source', 'D''Source describes Kanche/Marbles as played all over India; Pan-India is used as a broad distribution label.'),
    (1007, 8, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Stapu under Madhya Pradesh.'),
    (1007, 9, 'Regional name documented by D''Source', 'D''Source records Chhipri as a regional name for Stapoo in Maharashtra.'),
    (1007, 16, 'Regional name documented by D''Source', 'D''Source records Kith Kith as a regional name for Stapoo in West Bengal.'),
    (1007, 20, 'Regional name documented by D''Source', 'D''Source records Tikkar Billa as a name used in North India; Northern India is represented as a broad cultural region.'),
    (1008, 11, 'Regional association documented by D''Source', 'D''Source describes Kokla Chappaki as a traditional game played in the streets of Punjab.'),
    (1009, 6, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Pallanguzhi (beads game) under Kerala.'),
    (1010, 12, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Adu Puli Attam under Tamil Nadu.'),
    (1010, 1, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Aadu Puli Aatam under Andhra Pradesh.'),
    (1010, 5, 'Regional name documented by D''Source', 'D''Source states that the game is also known as Huli Gatta in Karnataka.'),
    (1011, 5, 'CBSE state-wise list', 'CBSE Circular 71/2019 Annexure A lists Chowka Bara under Karnataka.'),
    (1011, 6, 'Regional name documented by D''Source', 'D''Source records Pakidakal and Kavidi Kali as Malayalam names for Chauka Bara.'),
    (1011, 1, 'Regional name documented by D''Source', 'D''Source records Ashta Chamma as a Telugu name for Chauka Bara.'),
    (1011, 12, 'Regional name documented by D''Source', 'D''Source records Daayam and Thaayam as Tamil names for Chauka Bara.');

-- GAME_ALIAS (40 rows)
INSERT INTO game_alias (alias_id, game_id, alias_name, language) VALUES
    (1, 1002, 'Gulli Danda', 'Variant spelling'),
    (2, 1002, 'Kitti Pul', 'Tamil'),
    (3, 1002, 'Danguli', 'Bengali'),
    (4, 1002, 'Chinni Dandu', 'Kannada'),
    (5, 1002, 'Viti Dandu', 'Marathi'),
    (6, 1002, 'Gooti Billa', 'Telugu'),
    (7, 1003, 'Kabbadi', 'Variant spelling'),
    (8, 1003, 'Chedugudu', 'Regional (South India)'),
    (9, 1003, 'Hu-Tu-Tu', 'Regional (South India)'),
    (10, 1003, 'Hadudu', 'Regional (East India)'),
    (11, 1003, 'Chu-Kit-Kit', 'Regional (East India)'),
    (12, 1004, 'Kho-Kho', 'Variant spelling'),
    (13, 1005, 'Pithoo', 'Regional name'),
    (14, 1005, 'Sitoliya', 'Regional name'),
    (15, 1005, 'Saat Patha', 'Regional name'),
    (16, 1005, 'Lingocha', 'Regional name'),
    (17, 1005, 'Ezhu Kallu', 'Regional name'),
    (18, 1005, 'Dabba Kal', 'Regional name'),
    (19, 1006, 'Kanche', 'Regional name'),
    (20, 1006, 'Kanchey', 'Regional name (North India)'),
    (21, 1006, 'Golli Gundu', 'Regional name (South India)'),
    (22, 1007, 'Tikkar Billa', 'Regional name (North India)'),
    (23, 1007, 'Chhipri', 'Regional name (Maharashtra)'),
    (24, 1007, 'Kith Kith', 'Regional name (West Bengal)'),
    (25, 1008, 'Kokla Chapaki', 'Variant spelling'),
    (26, 1008, 'Ghodha Chamar Khai', 'Regional alternative name'),
    (27, 1009, 'Pallankuzi', 'Variant spelling'),
    (28, 1009, 'Pallanguli', 'Tamil / regional name'),
    (29, 1009, 'Pallakuli', 'Variant spelling'),
    (30, 1009, 'Ali Guli Mane', 'Kannada'),
    (31, 1010, 'Aadu Puli Aatam', 'Variant spelling'),
    (32, 1010, 'Puli Joodam', 'Telugu'),
    (33, 1010, 'Huli Gatta', 'Kannada'),
    (34, 1011, 'Katte Mane', 'Kannada'),
    (35, 1011, 'Pakidakal', 'Malayalam'),
    (36, 1011, 'Kavidi Kali', 'Malayalam'),
    (37, 1011, 'Ashta Chamma', 'Telugu'),
    (38, 1011, 'Daayam', 'Tamil'),
    (39, 1011, 'Thaayam', 'Tamil'),
    (40, 1011, 'Kanna Duaa', 'Hindi');

-- GAME_EQUIPMENT (23 rows)
INSERT INTO game_equipment (game_id, equipment_id, quantity, is_mandatory, notes) VALUES
    (1001, 9001, 1, TRUE, 'One blindfold is described for the denner.'),
    (1002, 9002, 1, TRUE, 'One long danda is used by the hitter.'),
    (1002, 9003, 1, TRUE, 'One short tapered gilli is used with the danda.'),
    (1003, 9004, 1, TRUE, 'The documented version uses a rectangular court divided by a centre line.'),
    (1004, 9005, 1, TRUE, 'The cited standard description specifies a 29 m × 16 m court.'),
    (1004, 9006, 2, TRUE, 'One pole is placed at each end of the central line.'),
    (1005, 9007, 7, TRUE, 'The source gives a range of 7–11 stones; quantity stores the lower end of that range.'),
    (1005, 9008, 1, TRUE, 'One softball is used by the hitter team.'),
    (1006, 9009, 2, TRUE, 'Two marbles are contributed by each player in the documented version.'),
    (1007, 9010, 1, TRUE, 'One small flat stone is used as the marker.'),
    (1007, 9011, 1, TRUE, 'Grid is drawn on flat ground; pattern varies by region.'),
    (1008, 9012, 1, TRUE, 'One small piece of cloth is used by the seeker.'),
    (1009, 9013, 1, TRUE, 'Common board has two rows of seven pits; other boards and layouts exist.'),
    (1009, 9014, 84, TRUE, 'Common cited setup: six counters in each of fourteen pits. Counter type and quantity vary by local version.'),
    (1010, 9015, 1, TRUE, 'The documented board has 23 intersection positions.'),
    (1010, 9016, 3, TRUE, 'Three tiger pieces in the documented version.'),
    (1010, 9017, 15, TRUE, 'Fifteen goat pieces in the documented version.'),
    (1011, 9018, 1, TRUE, 'The documented board is 5×5.'),
    (1011, 9019, 4, TRUE, 'Four cowries are thrown to determine movement.'),
    (1011, 9020, 4, TRUE, 'Four pawns per player; total pawns depend on number of players.'),
    (1012, 9021, 1, TRUE, 'The documented board is 10×10 and numbered from 1 to 100.'),
    (1012, 9022, 1, TRUE, 'One die is used to determine movement.'),
    (1012, 9023, 1, TRUE, 'Quantity is one token per player; total depends on number of players.');

-- GAME_SOURCE (38 rows)
INSERT INTO game_source (game_id, source_id, supporting_information) VALUES
    (1001, 2, 'Used for broad classification context (indoor/outdoor/board games).'),
    (1001, 3, 'Supports the description, setup, blindfold use and variant rule summary.'),
    (1002, 2, 'Used for broad classification context.'),
    (1002, 4, 'Supports description, minimum group size, regional names, rules and gilli/danda equipment.'),
    (1002, 1, 'CBSE Annexure A supports state-wise listings and regional occurrence.'),
    (1002, 15, 'Ministry release includes Gilli Danda among documented indigenous games.'),
    (1003, 2, 'Used for broad classification context.'),
    (1003, 5, 'Supports team size, raid and defensive objective, regional names and court setup.'),
    (1003, 1, 'CBSE Annexure A supports state-wise listings.'),
    (1003, 15, 'Ministry release includes Kabaddi among documented indigenous disciplines.'),
    (1004, 2, 'Used for broad classification context.'),
    (1004, 6, 'Supports court dimensions, team composition, innings and play description.'),
    (1004, 1, 'CBSE Annexure A supports state-wise listings.'),
    (1004, 15, 'Ministry release includes Kho-Kho among documentaries of indigenous games.'),
    (1005, 2, 'Used for broad classification context.'),
    (1005, 7, 'Supports team size, equipment range, rules, variants and alternate names.'),
    (1005, 1, 'CBSE Annexure A lists Sitholia under Madhya Pradesh; cross-referenced with D''Source''s Sitoliya variant name.'),
    (1005, 15, 'Ministry release includes Lagori among documentaries of indigenous games.'),
    (1006, 2, 'Used for broad classification context.'),
    (1006, 8, 'Supports common names, circle version, equipment quantity and scoring summary.'),
    (1006, 1, 'CBSE Annexure A supports Maharashtra and Odisha mentions.'),
    (1007, 2, 'Used for broad classification context.'),
    (1007, 9, 'Supports commonly used player range, equipment, hopping setup, rules and regional names.'),
    (1007, 1, 'CBSE Annexure A lists Stapu under Madhya Pradesh.'),
    (1008, 2, 'Used for broad classification context.'),
    (1008, 10, 'Supports Punjab association, cloth equipment and documented circle-play rules.'),
    (1009, 2, 'Used for broad classification context.'),
    (1009, 11, 'Supports board layout, counters, common setup, sowing and capture rules.'),
    (1009, 1, 'CBSE Annexure A lists Pallanguzhi under Kerala.'),
    (1010, 2, 'Used for broad classification context.'),
    (1010, 12, 'Supports the two-player format, 23-position board, three tigers, fifteen goats and objectives.'),
    (1010, 1, 'CBSE Annexure A supports Tamil Nadu and Andhra Pradesh listings.'),
    (1011, 2, 'Used for broad classification context.'),
    (1011, 13, 'Supports board size, player range, cowrie movement, pawns, regional names and winning objective.'),
    (1011, 1, 'CBSE Annexure A lists Chowka Bara under Karnataka.'),
    (1012, 2, 'Used for broad classification context.'),
    (1012, 14, 'Supports the ancient-game description, board size, dice, token movement and winning objective.'),
    (1009, 16, 'Supports additional alternative titles, regional forms and the note that board layouts and rules vary by region.');

-- RULESET (12 rows)
INSERT INTO ruleset (ruleset_id, game_id, ruleset_name, setup_instructions, winning_condition, min_players, max_players, is_verified) VALUES
    (5001, 1001, 'D''Source documented version', 'One participant is selected as the denner and blindfolded with a piece of cloth. Other participants move around in an open space and may make sounds to guide the denner.', 'The denner tries to catch another participant. In a documented variant, the denner must also identify the caught player correctly. The caught player becomes the next denner when the applicable rule is satisfied.', 2, NULL, TRUE),
    (5002, 1002, 'D''Source documented version', 'Players form a hitter side and an opposing side. The player uses the long danda to flick the short tapered gilli into the air and strike it for distance.', 'The opposing side attempts to catch the gilli. A hitter''s turn ends if the gilli is caught or if the hitter fails to flick it after three chances. The cited description measures the hitter''s score by distance; local scoring rules vary.', 4, NULL, TRUE),
    (5003, 1003, 'D''Source documented team version', 'Two teams of seven take positions on opposite sides of a rectangular court. A raider crosses into the opposing half while continuously chanting Kabaddi in one breath, attempts to touch opponents and returns to their half.', 'The raider scores by touching opponents and returning safely. Defenders try to hold the raider and prevent a return. The cited description states that the team left with players on the court wins.', 14, 14, TRUE),
    (5004, 1004, 'D''Source documented team version', 'The cited format uses two teams of 12; nine enter the court and three are reserves. Eight chasers sit on the central line facing alternate directions; one active chaser begins near a pole. Defenders enter in batches of three.', 'Teams alternate between chasing and defence. The objective is to dismiss/tag all opponents in the shortest time. The cited description gives seven-minute chasing and running turns; local and formal competition rules may differ.', 24, 24, TRUE),
    (5005, 1005, 'D''Source documented version', 'Two teams (at least three players per team) play with a stack of 7–11 flat stones and a softball. The seeker team attempts to knock down the stack and rebuild it; the hitter team tries to hit seekers with the ball.', 'The seeker team tries to rebuild the pile before its players are hit. Teams reverse roles when a seeker is hit before the pile is rebuilt. The source describes the team that restores more piles over the specified period as the winner.', 6, NULL, TRUE),
    (5006, 1006, 'D''Source documented circle version', 'Draw a circle approximately 2–3 feet in diameter. Each player contributes two marbles to the centre. Players take turns shooting their own marbles from a throwing line to knock marbles out of the circle.', 'Players keep marbles they knock out. The game ends when no marbles remain in the circle; the player with the most collected marbles wins. Other regional versions also exist.', NULL, NULL, TRUE),
    (5007, 1007, 'D''Source documented version', 'Draw a numbered hopping grid on flat ground using chalk or a stick in sand. Players take turns throwing a small flat stone into the first square and hopping through the grid, using one or both feet according to the square. D''Source notes that any number may play; 3–5 players are common, and larger groups can use additional grids.', 'A player progresses the marker through the numbered grid. A turn is lost if the marker misses its square or the player loses balance. The first player to move the marker through the entire grid wins. Grid layouts vary by region.', NULL, NULL, TRUE),
    (5008, 1008, 'D''Source documented version', 'Players sit cross-legged in a circle except for one seeker carrying a small piece of cloth. The seeker moves around the circle, singing, and drops the cloth behind one seated player.', 'The player who notices the cloth picks it up and chases the seeker, who tries to occupy the vacated place. If the seeker is tagged, the seeker continues; otherwise the other player becomes seeker.', 2, NULL, TRUE),
    (5009, 1009, 'D''Source documented version', 'Use a rectangular board with two rows of seven pits. The cited common setup places six counters in each pit. A player picks up counters from one pit and sows them one by one in an anti-clockwise direction, continuing according to the local rules.', 'Captures occur in the documented version when the final counter reaches a pit before an empty pit; a four-counter capture is also described. A round ends when no counters remain. The source documents multi-round variants, so no single universal match winner is asserted here.', 2, 2, TRUE),
    (5010, 1010, 'D''Source documented version', 'Use a board with 23 intersection points, three tiger pieces and fifteen goat pieces. One tiger begins at the apex and two at the inner positions nearest the apex; goats begin off the board and are placed according to the turn sequence.', 'Tigers attempt to capture five or more goats by jumping to an adjacent free position. Goats attempt to surround and immobilize all three tigers. The source describes these as the respective winning objectives.', 2, 2, TRUE),
    (5011, 1011, 'D''Source documented version', 'Use a 5×5 board, four pawns per player and four cowries to determine movement. Players move pawns along the described path; the middle square and middle square on each edge are safe places.', 'A pawn landing on an opponent''s occupied square sends that pawn back to the start. The first player to move all their pawns to the innermost square wins. The source records regional names and variants.', 2, 4, TRUE),
    (5012, 1012, 'D''Source documented version', 'Use a 10×10 board numbered from 1 to 100, one die and player tokens. Players take turns rolling the die and advancing their token by the indicated number of squares.', 'A token landing at a ladder''s base climbs; a token landing at a snake''s mouth descends to its tail. The first player to reach square 100 wins.', 2, 4, TRUE);

-- ---------------------------------------------------------------------
-- Move each identity sequence past the highest seeded ID, so the next
-- INSERT without an explicit ID (e.g. a new game) gets the next free number.
-- ---------------------------------------------------------------------
SELECT
    setval(pg_get_serial_sequence('category', 'category_id'), (SELECT MAX(category_id) FROM category)) AS category_last_id,
    setval(pg_get_serial_sequence('region', 'region_id'), (SELECT MAX(region_id) FROM region)) AS region_last_id,
    setval(pg_get_serial_sequence('equipment', 'equipment_id'), (SELECT MAX(equipment_id) FROM equipment)) AS equipment_last_id,
    setval(pg_get_serial_sequence('source', 'source_id'), (SELECT MAX(source_id) FROM source)) AS source_last_id,
    setval(pg_get_serial_sequence('game', 'game_id'), (SELECT MAX(game_id) FROM game)) AS game_last_id,
    setval(pg_get_serial_sequence('game_alias', 'alias_id'), (SELECT MAX(alias_id) FROM game_alias)) AS game_alias_last_id,
    setval(pg_get_serial_sequence('ruleset', 'ruleset_id'), (SELECT MAX(ruleset_id) FROM ruleset)) AS ruleset_last_id;

COMMIT;
