# so101-arm

SO-101 leader and follower arms on LeRobot. The goal is to record demos, train ACT and measure it
over 20 trials. `COMMANDS.md` has the everyday commands and the reasons behind them, so read it
before suggesting one. `LOG.md` gets one line per session.

## The arms move

- Don't start teleop, recording, replay, calibration or a policy yourself. Give Stan the command to run.
- The follower goes straight to the leader's pose on start. Ctrl-C cuts torque, so a raised arm drops.
- 12 V goes to the follower and 5 V to the leader. 12 V burns the leader's motors.
- `inspect_motors.py`, `restore_calibration.py` and `camera_index.py` only read. `check_ids.py` and
  `find_mid_pose.py` turn torque off. `set_motor_id.py` and `safe_calibrate.py` write to the motors.

## Fixed until the 20 trials are done

- The lerobot version, which has to match the one LeLab runs.
- Calibration, once demos exist. Back up the current files into `calibration-backups/` and commit
  them before any recalibration. If the files are missing, run `restore_calibration.py` before
  teleop, calibration or LeLab.
- The camera names `wrist` and `front`, because the dataset keys come from them.

## Checks

There are no tests. `uvx ruff check .` is the only check that needs no hardware. With the arms
plugged in, use the scripts under Checks in `COMMANDS.md`.

- Camera indexes change with whatever else is plugged in. Get them from `camera_index.py`, never
  hard-code them. Serial ports are in `ports.sh`.
- `study-hub/so101-arm-data.js` is built by `pack_arm.py`, so don't edit it by hand. To see the hub,
  run `python3 -m http.server -d study-hub 8000`.
