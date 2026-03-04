import { useEffect } from "react";
import "./app.scss";
import CanvasInit from "./three/canvasInit";
import { Hud } from "./ui/hud";
import { TutorialHud } from "./ui/tutorialHud";
import { MainMenu } from "./ui/mainMenu";
import { PlaySelect } from "./ui/playSelect";
import { LobbyCreate } from "./ui/lobbyCreate";
import { LobbyJoin } from "./ui/lobbyJoin";
import { PrivateMatch } from "./ui/privateMatch";
import { useGameStore } from "./store/useGameStore";
import { LOCAL_PLAYER_ID } from "./game/gameConfig";

function App() {
  const addPlayer = useGameStore((s) => s.addPlayer);
  const removePlayer = useGameStore((s) => s.removePlayer);
  const screen = useGameStore((s) => s.screen);

  useEffect(() => {
    addPlayer(LOCAL_PLAYER_ID);
    return () => removePlayer(LOCAL_PLAYER_ID);
  }, [addPlayer, removePlayer]);

  return (
    <>
      <CanvasInit />
      {screen === "menu" && <MainMenu />}
      {screen === "play-select" && <PlaySelect />}
      {screen === "private-match" && <PrivateMatch />}
      {screen === "lobby-create" && <LobbyCreate />}
      {screen === "lobby-join" && <LobbyJoin />}
      {screen === "game" && <Hud />}
      {screen === "tutorial" && <TutorialHud />}
    </>
  );
}

export default App;
