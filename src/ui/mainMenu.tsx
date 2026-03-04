import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { Typography } from "../components/typography";
import styles from "./menu.module.scss";

export function MainMenu() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <Typography variant="display" className={styles.title}>
          Rolling Balls
        </Typography>
        <Button
          label="Play"
          color="green"
          onClick={() => setScreen("play-select")}
        />
      </div>
    </div>
  );
}
