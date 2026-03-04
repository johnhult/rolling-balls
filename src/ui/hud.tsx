import { useEffect } from "react";
import { useGameStore } from "../store/useGameStore";
import {
  MAX_LIVES,
  MAX_PLAYERS,
  SLOT_COLORS,
  LOCAL_PLAYER_ID,
} from "../game/gameConfig";
import clsx from "clsx";
import { Typography } from "../components/typography";
import styles from "./hud.module.scss";

/** Player labels — index matches slot index. */
const PLAYER_LABELS = ["Player 1", "Player 2", "Player 3", "Player 4"];

function LifeIcon({ filled, color }: { filled: boolean; color: string }) {
  return (
    <span
      className={clsx(styles.lifeIcon, filled ? styles.filled : styles.empty)}
      style={filled ? { color } : undefined}
    >
      ●
    </span>
  );
}

interface PlayerBoxProps {
  slotIndex: number;
  lives: number;
  isLocal: boolean;
  isEmpty: boolean;
}

function PlayerBox({ slotIndex, lives, isLocal, isEmpty }: PlayerBoxProps) {
  const color = SLOT_COLORS[slotIndex];
  const dead = !isEmpty && lives <= 0;

  return (
    <div
      className={clsx(
        styles.playerBox,
        isEmpty && styles.emptySlot,
        dead && styles.dead,
        isLocal && styles.local,
      )}
      style={{ "--slot-color": color } as React.CSSProperties}
    >
      <Typography variant="body-sm" as="span" className={styles.playerLabel}>
        {isEmpty ? "—" : PLAYER_LABELS[slotIndex]}
      </Typography>
      <div className={styles.lives}>
        {Array.from({ length: MAX_LIVES }, (_, i) => (
          <LifeIcon key={i} filled={!isEmpty && i < lives} color={color} />
        ))}
      </div>
    </div>
  );
}

export function Hud() {
  const mySlotIndex = useGameStore((s) => s.mySlotIndex);
  const remotePlayers = useGameStore((s) => s.remotePlayers);
  const players = useGameStore((s) => s.players);
  const gameCountdown = useGameStore((s) => s.gameCountdown);
  const setGameCountdown = useGameStore((s) => s.setGameCountdown);

  // Tick countdown down once per second, clear when it reaches 0
  useEffect(() => {
    if (gameCountdown === null || gameCountdown <= 0) {
      if (gameCountdown === 0) setGameCountdown(null);
      return;
    }
    const id = setTimeout(() => setGameCountdown(gameCountdown - 1), 1000);
    return () => clearTimeout(id);
  }, [gameCountdown, setGameCountdown]);

  // Build a map of slotIndex → lives for all known players
  const slotLives = new Map<number, number>();
  // Local player
  const localPlayer = players[LOCAL_PLAYER_ID];
  if (localPlayer) slotLives.set(mySlotIndex, localPlayer.lives);
  // Remote players
  for (const rp of remotePlayers) {
    const ps = players[rp.id];
    slotLives.set(rp.slotIndex, ps?.lives ?? MAX_LIVES);
  }

  const localIsAlive = localPlayer?.isAlive ?? true;

  return (
    <div className={styles.hud}>
      <div className={styles.playerBar}>
        {Array.from({ length: MAX_PLAYERS }, (_, i) => (
          <PlayerBox
            key={i}
            slotIndex={i}
            lives={slotLives.get(i) ?? 0}
            isLocal={i === mySlotIndex}
            isEmpty={!slotLives.has(i)}
          />
        ))}
      </div>

      {!localIsAlive && (
        <div className={styles.gameOverOverlay}>
          <Typography variant="display-sm" as="div" className={styles.gameOver}>
            Game Over
          </Typography>
        </div>
      )}

      {gameCountdown !== null && gameCountdown > 0 && (
        <div className={styles.countdownOverlay}>
          <Typography variant="display" as="div" className={styles.countdown}>
            {gameCountdown}
          </Typography>
        </div>
      )}
    </div>
  );
}
