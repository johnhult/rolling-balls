import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { ButtonShape } from "../gfx/buttonShape";
import { resolveGameColors } from "../gfx/buttonPresets";
import styles from "./tutorialHud.module.scss";

/* ── Key cap — square game-button style ─────────────────────────────── */

const keyColors = resolveGameColors("charcoal");

function KeyCap({ label }: { label: string }) {
  return (
    <div className={styles.keyCap}>
      <ButtonShape
        baseColor={keyColors.baseColor}
        highlightColor={keyColors.highlightColor}
        className={styles.shape}
      />
      <span className={styles.keyLabel}>{label}</span>
    </div>
  );
}

function SpaceBar() {
  return (
    <div className={styles.spaceBar}>
      <ButtonShape
        baseColor={keyColors.baseColor}
        highlightColor={keyColors.highlightColor}
        className={styles.shape}
      />
      <span className={styles.keyLabel}>Space</span>
    </div>
  );
}

/* ── Tutorial HUD ───────────────────────────────────────────────────── */

export function TutorialHud() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className={styles.hud}>
      {/* Leave button — top-left */}
      <div className={styles.leaveBtn}>
        <Button
          label="← Leave"
          color="darkWine"
          onClick={() => setScreen("play-select")}
        />
      </div>

      {/* Controls guide — bottom-center */}
      <div className={styles.controlsGuide}>
        {/* WASD group */}
        <div className={styles.controlGroup}>
          <div className={styles.wasdGrid}>
            <div className={styles.keyW}>
              <KeyCap label="W" />
            </div>
            <div className={styles.keyA}>
              <KeyCap label="A" />
            </div>
            <div className={styles.keyS}>
              <KeyCap label="S" />
            </div>
            <div className={styles.keyD}>
              <KeyCap label="D" />
            </div>
          </div>
          <span className={styles.controlLabel}>Move</span>
        </div>

        {/* Space group */}
        <div className={styles.controlGroup}>
          <SpaceBar />
          <span className={styles.controlLabel}>Dash</span>
        </div>
      </div>
    </div>
  );
}
