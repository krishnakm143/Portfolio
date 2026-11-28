# Blender asset handoff

The first release of the immersive hero uses a procedural Three.js AI-core scene, so it runs before any custom 3D asset exists.

When the Blender/Higgsfield asset is ready:

1. Export the hero core from Blender as **glTF Binary (.glb)**.
2. Use a centered origin, apply rotation and scale, and keep the hero asset close to 2 Blender units across.
3. Prefer one mesh or a small number of named meshes; remove hidden geometry and unused materials.
4. Keep the initial asset lightweight (target under 8 MB; use 1K–2K textures and mesh compression where it does not visibly damage the asset).
5. Put the final file here as `public/models/ai-core.glb`.
6. Add the model with Three.js `GLTFLoader` (or `useLoader(GLTFLoader, "/models/ai-core.glb")` inside the React Three Fiber scene). Keep the procedural core as the loading/error fallback.

Suggested Blender collection names:

- `Portfolio_AI_Core` — main reactor mesh and shell
- `Portfolio_Orbit_Rings` — optional orbit rings
- `Portfolio_Accent_Nodes` — small emissive nodes

Keep text, labels, navigation and project descriptions as HTML/CSS rather than baking them into the GLB. That keeps the site searchable, accessible and responsive.
