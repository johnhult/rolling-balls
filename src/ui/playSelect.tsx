import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { Typography } from "../components/typography";
import styles from "./menu.module.scss";

export function PlaySelect() {
  const setScreen = useGameStore((s) => s.setScreen);

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <Typography variant="display" as="h2" className={styles.title}>
          Select Mode
        </Typography>
        <div className={styles.stack}>
          <Button
            label="Quick Play"
            color="blue"
            onClick={() => setScreen("game")}
          />
          <Button
            label="Private Match"
            color="violet"
            onClick={() => setScreen("private-match")}
          />
          <Button
            label="Tutorial"
            color="aqua"
            onClick={() => setScreen("tutorial")}
          />
          <Button
            style={{ marginTop: "var(--space-md)" }}
            color="darkWine"
            label="← Back"
            onClick={() => setScreen("menu")}
          />
        </div>
      </div>
    </div>
  );
}
