# Rolling Balls – Project Documentation

A real-time multiplayer physics game built with React, Three.js (react-three-fiber), and Rapier physics. Players control balls on a shared arena, bumping each other off the edge to win. Supports quick matches and private lobbies.

---

## Stack

| Layer        | Technology                                 |
| ------------ | ------------------------------------------ |
| Framework    | React 19 + Vite                            |
| 3D rendering | Three.js via `@react-three/fiber` (WebGPU) |
| Physics      | Rapier via `@react-three/rapier`           |
| Helpers      | `@react-three/drei` (OrbitControls, etc.)  |
| State        | Zustand v5                                 |
| Debug UI     | Leva                                       |
| Multiplayer  | WebSockets (stubbed, not yet implemented)  |

---

## Implemented Features

- **WebGPU renderer** via `@react-three/fiber` with `WebGPURenderer`
- **Cylindrical arena** with Rapier collider, icy floor friction
- **Ball physics** — torque-based rolling, camera-relative WASD controls, procedural stripe texture
- **Soft shadows** — `PCFSoftShadowMap`, 2048×2048 shadow map, declarative orthographic shadow camera
- **TSL Pristine Grid shader** on arena floor
- **Lives system** — tracked in Zustand store per player; ball death triggers `loseLife`
- **HUD** — lives display (filled/empty dots) + game over state
- **Navigation flow** — 6 screens: `menu → play-select → private-match → lobby-create / lobby-join → game`
- **Lobby code generator** — `adjective-creature-object` format, 125,000 combinations (oatmeal-flavoured word lists)
- **Network stub** — `createLobby`, `joinLobby`, `leaveLobby`, `startGame`, `onEvent` interface ready for real WebSocket implementation
- **Game buttons** — SVG shape with 9 colour presets, dynamic width, Wendy One label
- **Fonts** — Wendy One (display headings) + Nunito (body)

---

## Game Rules

### General

- **4 players max** per match
- Falling off the arena edge costs one life; the ball respawns after a short delay
- **On death the ball keeps its momentum** — the player loses control (no input effect) but the ball continues rolling with its current velocity and angular momentum until the respawn timer fires, at which point it teleports back to the spawn position
- Last player with lives remaining wins; if multiple players survive to the end, the player with the most lives wins

### Quick Match

- **5 lives** per player
- **3-minute time limit** — when the timer expires, the player with the most lives wins
- Players who lose all lives are eliminated and spectate the remainder

### Private Lobby

- **5 lives** per player (default; host can adjust — _not yet implemented_)
- **No time limit** by default — match ends only when one player remains
- Host controls match start; other players see a waiting screen until the host starts

---

## Character

Each player's ball has the following customisable properties:

| Property         | Type                                      | Description                           |
| ---------------- | ----------------------------------------- | ------------------------------------- |
| `primaryColor`   | hex colour                                | Main ball colour                      |
| `secondaryColor` | hex colour                                | Accent/stripe/pattern contrast colour |
| `pattern`        | `"striped"` \| `"checkered"` \| `"noise"` | Texture pattern drawn on the ball     |

Textures are generated procedurally on a canvas at runtime — no image assets required. The pattern and colours are passed as props to the `Ball` component.

A **character select screen** is planned before matches begin (see Roadmap).

---

## Roadmap

### Near-term

- [ ] Real WebSocket multiplayer (replace network stub)
- [ ] Character select screen (pattern + colour pickers)
- [ ] Lobby settings (host can change lives count, time limit)
- [ ] Spectator mode for eliminated players

### Future

- **User accounts** — registration/login to persist stats (wins, losses, time played, favourite character), unlock special skins, and save a default character loadout
- **Special skins** — earned through gameplay milestones or future cosmetic system
- **Stats tracking** — per-player history, leaderboards

---

## Decisions

### Arena

- **Shape: open-top cylinder** (no walls) — keeps the arena simple; shape may be swappable later so constants (`RADIUS`, `FLOOR_THICKNESS`, `SEGMENTS`) are kept at the top of `arena.tsx`.
- **Floor friction: `0.25`** — low enough for a slippery feel while still allowing directional control. Adjust on the `CylinderCollider` friction prop.
- **Floor top is at `y = 1`** — the arena group is offset by `-(FLOOR_THICKNESS / 2) + 1` so the visible surface always sits at world `y = 1` regardless of thickness changes.

### Ball

- **Movement via torque, not linear impulse** — rolling force applied as `applyTorqueImpulse` so the ball physically rolls rather than sliding. Torque axis = `up × dir` = `(dir.z, 0, -dir.x)`.
- **Camera-relative controls** — WASD directions are projected onto the camera's XZ plane, so pressing W always rolls away from the viewer regardless of orbit angle.
- **Arrow indicator uses angular velocity** — the debug arrow derives its direction from the ball's actual angular velocity (`(-angVel.z, 0, angVel.x)`) rather than the last key pressed. This means it reflects truthful physics state, including drift. Falls back to the last known direction when the ball is nearly still, and points toward the origin before any movement.
- **Stripe texture generated on canvas** — no image assets needed; stripes are drawn procedurally at runtime and react to the `color` prop. Useful for distinguishing players.
- **Leva debug panel (Ball folder)** — exposes `torqueStrength`, `linearDamping`, `angularDamping`, and `debug > arrow` toggle for live tuning without reloads.

### Multiplayer (planned)

- **Max 4 players** — spawn positions are computed from a `spawnRadius` (default **2 m**, tunable via Leva `Ball > debug > Spawn radius`) and a fixed angle per player slot:
  - Index 0 → West (angle = 180°) → faces East
  - Index 1 → East (angle = 0°) → faces West
  - Index 2 → North (angle = -90°) → faces South
  - Index 3 → South (angle = 90°) → faces North
- The `Ball` component accepts a `playerIndex` prop (0–3) to select its spawn slot.
- The `isLocalPlayer` prop already separates input handling from rendering — remote balls will receive position/rotation updates via sockets instead of applying WASD input.

---

## File Structure

```
src/three/
  canvasInit.tsx      # Canvas setup, camera, OrbitControls, Leva
  canvasContent.tsx   # Scene contents: lights, fog, Physics wrapper
  arena/
    arena.tsx         # Cylindrical floor with physics collider
  ball/
    ball.tsx          # Player ball: physics, controls, stripe texture, debug arrow
```

---

## DX Conventions

- **Leva labels use camelCase** — all `label` strings in `useControls` must be camelCase (e.g. `"spawnRadius"`, `"torqueStrength"`). This keeps the panel consistent and avoids mixed casing across controls.

---

## Notes for AI

> **This section must always remain the last section in this file.** When adding new top-level sections, insert them before "Notes for AI", never after.

### CSS Units

- Use `px` for all spacing: `padding`, `margin`, `gap`, `border-width`, `outline-width`, `border-radius`.
- Use `rem` for **font sizes only** (`font-size` declarations), expressed as `calc(Xrem / 16)` where X is the intended pixel size — e.g. `calc(16rem / 16)` for 16px, `calc(24rem / 16)` for 24px. This keeps intent readable while respecting user font scaling.
- Do **not** use `rem` or `em` for spacing/layout unless explicitly asked.

**Rationale** (Josh Comeau, _The Surprising Truth About Pixels and Accessibility_): Browser font scaling changes `rem`/`em` but not `px`. Scaling spacing with font size reduces usable horizontal space, harming readability. Only typography should adapt to the user's font size preference; browser zoom scales everything including `px`, so accessibility is preserved.

**Mental model:** _"Should this grow when the user increases their browser font size?"_ — Yes → `rem`. No → `px`.

**Exception:** vertical margins on prose text (`margin-top`/`margin-bottom` on `p`, `h1`–`h6`) may use `em`/`rem` since they're tied to type size.

### TypeScript

- Do **not** use `any`. If a situation seems to require it, stop and discuss with the developer first to reach a conclusion before proceeding.
- Prefer `unknown` for genuinely unknown values, narrow with type guards, or model the type properly.

### File & Component Naming

- All source files (components, hooks, utilities, shaders) use **camelCase** filenames — e.g. `ball.tsx`, `canvasContent.tsx`, `remoteBall.tsx`, `useNetworkSync.ts`.
- The React component or function exported from the file **can** (and should) be PascalCase as per React convention — the filename just doesn't mirror that casing.
- Do **not** create PascalCase filenames (e.g. `RemoteBall.tsx`) for new files.

### SCSS Modules

- Component styles use CSS Modules with SCSS syntax (`.module.scss` files).
- Import pattern: `import styles from './component.module.scss'`
- Class names inside module files use camelCase (`.gameOver`, `.lifeIcon`, `.lifeIcon`, etc.).
- Reference with `styles.className` in JSX — TypeScript will catch typos.
- Global styles (CSS tokens, typography, resets) stay in plain `.scss` files (`index.scss`, `typography.scss`) — no module scoping.
- To combine a module class with a global `ty-*` typography class, use `clsx`:
  ```tsx
  className={clsx(styles.code, "ty-display-sm")}
  ```
- Do **not** create plain `.css` files for new components — always use `.module.scss`.

### clsx

- Use `clsx` for all `className` composition — conditional classes, combining module classes with global `ty-*` classes, etc.
- Do **not** use template literals or manual `.filter(Boolean).join(" ")` for class names.
- Import: `import clsx from 'clsx'`
