# Study hub

One page for working through the SO-101 bench and the theory behind it: the bench story with self-test questions, a failure log and a glossary that quizzes you. The sims run in the browser: a 3D arm built from the official URDF, a servo-bus fault finder, a one-joint teleop loop, and ACT's tensor shapes on this rig's camera modes. Sections fold, and the page remembers which ones you closed.

`course/` turns §2–5 of [Robot Learning: A Tutorial](https://arxiv.org/abs/2510.12403) into four units of short lessons, each with a sim and a quiz at the end: classical robotics, robot RL, imitation learning, and VLAs. The maths is worked through with numbers rather than left as notation. Progress is stored in the browser and shown on the hub's Course cards.

Written with Claude from my bench notes and measurements.

`fk-ik-hand-teleop.html` is a side view of the arm for comparing forward and inverse kinematics: turn the joints, drag a target for a damped least squares solver, or steer a simulated hand and switch between direct joint mapping and IK. It needs no server, so you can open the file directly.

## Open it

```sh
python3 -m http.server -d study-hub 8000
```

Then open http://localhost:8000/so101-study.html. Three.js and MathJax load from jsDelivr.

## Arm model

`so101-arm-data.js` is derived from the SO-101 URDFs and STLs in [TheRobotStudio/SO-ARM100](https://github.com/TheRobotStudio/SO-ARM100), licensed under Apache-2.0 (copy in `LICENSE-SO-ARM100`). `pack_arm.py` decimates the meshes, quantises vertices to 0.1 mm and packs both arms into one 2.8 MB file. To rebuild it from a clone of that repo:

```sh
uv run --with numpy --with trimesh python study-hub/pack_arm.py ../SO-ARM100/Simulation/SO101 study-hub/so101-arm-data.js
```
