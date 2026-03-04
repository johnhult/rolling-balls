import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { Typography } from "../components/typography";
import styles from "./menu.module.scss";

export function PrivateMatch() {
  const setScreen = useGameStore((s) => s.setScreen);
  const createLobby = useGameStore((s) => s.createLobby);

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <Typography variant="display" as="h2" className={styles.title}>
          Private Match
        </Typography>
        <div className={styles.stack}>
          <Button label="Create Lobby" color="violet" onClick={createLobby} />
          <Button
            label="Join Game"
            color="orange"
            onClick={() => setScreen("lobby-join")}
          />
          <Button
            style={{ marginTop: "var(--space-md)" }}
            color="darkWine"
            label="← Back"
            onClick={() => setScreen("play-select")}
          />
        </div>
      </div>
    </div>
  );
}
