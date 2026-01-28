Make sure you have read backend/README.md, stonks-frontend/README.md before running this.
This folder contains all the files to start the local to local integration, with emulator db.
Run the following commands in sequence in separate terminals, in the ROOT DIRECTORY of Stonks. 
Make sure to have your docker desktop running.
Make sure to activate your enviornment.
1. python integration/local_local_emulator_db/0_set_db_type.py -f backend/.env emulator 
2. sh integration/local_local_emulator_db/1_start_emulator.sh
3. sh integration/local_local_emulator_db/2_start_local_backend.sh
4. bash integration/local_local_emulator_db/3_start_local_frontend.sh

Note: depending on your system, the above commands may work for bash or sh