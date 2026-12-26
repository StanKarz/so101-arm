"""Rebuild an arm's lost calibration file from the values stored in its motors.

LeRobot writes each joint's homing offset and limits to the motors as well as to
a JSON file. If the file is lost and no motor has been recalibrated or swapped
since, reading the motors back gives the same calibration.

Run this before teleop, lerobot-calibrate or LeLab. Without the file they start
a new calibration, which overwrites the values this reads.

It only reads from the motors, and it won't replace a file that already exists.

Usage:
    source ports.sh
    uv run python restore_calibration.py follower $FOLLOWER_PORT
    uv run python restore_calibration.py leader $LEADER_PORT
"""

from __future__ import annotations

import argparse
import sys

from lerobot.motors import MotorCalibration
from lerobot.robots.so_follower import SO101Follower, SO101FollowerConfig
from lerobot.teleoperators.so_leader import SO101Leader, SO101LeaderConfig

ARMS = ("follower", "leader")
# Voltages are in the registers' units of 0.1 V
LIMIT_SPLIT = 100  # Max_Voltage_Limit is 120 or 140 on 12 V motors, 80 on 7.4 V ones
MIN_FOLLOWER_SUPPLY = 90
MAX_TRAVEL = 3900  # raw ticks, ~343 degrees; a calibrated joint covers ~190-230


def make_arm(arm: str, port: str) -> SO101Follower | SO101Leader:
    if arm == "follower":
        return SO101Follower(SO101FollowerConfig(port=port, id=arm))
    return SO101Leader(SO101LeaderConfig(port=port, id=arm))


def check_power_and_arm(arm: str, volts: dict[str, int], limits: dict[str, int]) -> None:
    """Exit if the bricks look swapped or the motors aren't this arm's type."""
    if any(volts[m] > limits[m] for m in volts):
        sys.exit("Unplug this arm now: it is over its motors' voltage limit. 12 V is for the follower only.")
    if wrong := [m for m, limit in limits.items() if (limit > LIMIT_SPLIT) != (arm == "follower")]:
        sys.exit(f"Not saved: {', '.join(wrong)} not the {arm}'s motor type. Is this the {arm}'s port?")
    if arm == "follower" and min(volts.values()) < MIN_FOLLOWER_SUPPLY:
        sys.exit("Not saved: the follower isn't on 12 V. If that brick is on the leader, unplug it now.")


def is_calibrated(motor: str, c: MotorCalibration) -> bool:
    if motor == "wrist_roll":  # a full turn by design, so only the offset tells it from a new motor
        return c.homing_offset != 0
    return 0 < c.range_max - c.range_min < MAX_TRAVEL


def main(arm: str, port: str) -> None:
    device = make_arm(arm, port)
    if device.calibration_fpath.exists():
        sys.exit(f"{device.calibration_fpath} already exists. Move it aside to rebuild it.")

    device.bus.connect()
    try:
        volts = device.bus.sync_read("Present_Voltage", normalize=False)
        limits = device.bus.sync_read("Max_Voltage_Limit", normalize=False)
        calibration = device.bus.read_calibration()
    finally:
        device.bus.disconnect(disable_torque=False)

    check_power_and_arm(arm, volts, limits)

    print(f"{'joint':<15}{'volts':>6}{'offset':>8}{'min':>6}{'max':>6}{'travel':>8}")
    for motor, c in calibration.items():
        travel = (c.range_max - c.range_min) * 360 / 4096
        print(
            f"{motor:<15}{volts[motor] / 10:>6.1f}{c.homing_offset:>8}"
            f"{c.range_min:>6}{c.range_max:>6}{travel:>7.0f}°"
        )

    if joints := [m for m, c in calibration.items() if not is_calibrated(m, c)]:
        sys.exit(f"Not saved: {', '.join(joints)} not calibrated. This arm needs a new calibration.")

    device.calibration = calibration
    device._save_calibration()
    print(f"Saved {device.calibration_fpath}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Rebuild a calibration file from the motors.")
    parser.add_argument("arm", choices=ARMS)
    parser.add_argument("port")
    args = parser.parse_args()
    main(args.arm, args.port)
