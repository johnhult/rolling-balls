import { useEffect, useState } from "react";
import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { Typography } from "../components/typography";
import { network, type LobbyPlayer } from "../network/network";
import clsx from "clsx";
import menuStyles from "./menu.module.scss";
import lobbyStyles from "./lobby.module.scss";
import { Bounce, toast, ToastContainer } from "react-toastify";

export function LobbyCreate() {
  const setScreen = useGameStore((s) => s.setScreen);
  const clearLobby = useGameStore((s) => s.clearLobby);
  const setLobbyStatus = useGameStore((s) => s.setLobbyStatus);
  const setGameCountdown = useGameStore((s) => s.setGameCountdown);
  const lobby = useGameStore((s) => s.lobby);
  const [remotePlayers, setRemotePlayers] = useState<LobbyPlayer[]>([]);

  useEffect(() => {
    if (lobby?.code) {
      network.createLobby(lobby.code);
    }
  }, [lobby?.code]);

  useEffect(() => {
    return network.onEvent((event) => {
      if (event.type === "lobby-state") {
        setRemotePlayers(event.state.players);
      } else if (event.type === "player-joined") {
        setRemotePlayers((prev) =>
          prev.some((p) => p.id === event.player.id)
            ? prev
            : [...prev, event.player],
        );
      } else if (event.type === "player-left") {
        setRemotePlayers((prev) => prev.filter((p) => p.id !== event.playerId));
      } else if (event.type === "game-starting") {
        setLobbyStatus("starting");
        setGameCountdown(event.countdown);
        setScreen("game");
      } else if (event.type === "lobby-dissolved") {
        clearLobby();
        setScreen("menu");
      }
    });
  }, [setLobbyStatus]);

  function handleCopy() {
    if (lobby?.code) {
      navigator.clipboard
        .writeText(lobby.code)
        .then(() => {
          toast(`Copied the lobby code!`, {
            pauseOnHover: true,
            draggable: true,
            progress: undefined,
            theme: "light",
            transition: Bounce,
          });
        })
        .catch((err) => {
          console.error("Failed to copy lobby code: ", err);
        });
    }
  }

  function handleBack() {
    setScreen("play-select");
    network.leaveLobby();
    clearLobby();
  }

  if (!lobby) return null;

  return (
    <div className={menuStyles.overlay}>
      <div className={menuStyles.panel}>
        <Typography
          variant="display"
          as="h2"
          mb={"var(--space-sm)"}
          className={menuStyles.title}
        >
          Private Match
        </Typography>
        <Typography
          variant="display-sm"
          as="p"
          color="white"
          className={lobbyStyles.hint}
        >
          Share this code with your friends
        </Typography>
        <button
          className={clsx(lobbyStyles.code)}
          onClick={handleCopy}
          title="Click to copy"
        >
          {lobby.code}
        </button>
        <Typography variant="body" as="p">
          click the code above to copy
        </Typography>

        {/* Player slots — current player highlighted above the rest */}
        {(() => {
          const mySlot = 0; // host is always slot 0
          const me = remotePlayers.find((p) => p.slotIndex === mySlot);
          const otherSlots = ([0, 1, 2, 3] as const).filter(
            (s) => s !== mySlot,
          );
          return (
            <>
              {/* "You" box */}
              <div className={lobbyStyles.mySlotRow}>
                <div
                  className={clsx(
                    lobbyStyles.slot,
                    lobbyStyles.mySlot,
                    me ? lobbyStyles.slotFilled : lobbyStyles.slotEmpty,
                    lobbyStyles[`slotColor${mySlot}`],
                  )}
                >
                  {me ? (
                    <>
                      <span className={lobbyStyles.slotDot} />
                      <Typography variant="label-sm" as="span">
                        You (Player {mySlot + 1})
                      </Typography>
                    </>
                  ) : (
                    <Typography
                      variant="label-sm"
                      as="span"
                      color="rgba(255,255,255,0.3)"
                    >
                      Empty
                    </Typography>
                  )}
                </div>
              </div>

              {/* Other slots */}
              <div className={lobbyStyles.slots}>
                {otherSlots.map((slotIndex) => {
                  const player = remotePlayers.find(
                    (p) => p.slotIndex === slotIndex,
                  );
                  return (
                    <div
                      key={slotIndex}
                      className={clsx(
                        lobbyStyles.slot,
                        player ? lobbyStyles.slotFilled : lobbyStyles.slotEmpty,
                        lobbyStyles[`slotColor${slotIndex}`],
                      )}
                    >
                      {player ? (
                        <>
                          <span className={lobbyStyles.slotDot} />
                          <Typography variant="label-sm" as="span">
                            {`Player ${slotIndex + 1}`}
                          </Typography>
                        </>
                      ) : (
                        <Typography
                          variant="label-sm"
                          as="span"
                          color="rgba(255,255,255,0.3)"
                        >
                          Empty
                        </Typography>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}

        <div className={lobbyStyles.status}>
          {lobby.status === "waiting" && (
            <Typography
              variant="body-sm"
              as="span"
              className={lobbyStyles.waiting}
            >
              {remotePlayers.length < 2
                ? "Waiting for at least 1 more player…"
                : `${remotePlayers.length} / 4 players — ready to start`}
            </Typography>
          )}
          {lobby.status === "starting" && (
            <Typography variant="label-sm" className={lobbyStyles.starting}>
              Game is starting!
            </Typography>
          )}
        </div>
        <Button
          label="Start Game"
          color="green"
          disabled={remotePlayers.length < 2}
          onClick={() => {
            network.startGame();
          }}
        />
        <Button
          style={{ marginTop: "var(--space-md)" }}
          color="darkWine"
          label="← Back"
          onClick={handleBack}
        />
        <ToastContainer
          position="bottom-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop={false}
          closeOnClick={false}
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
          transition={Bounce}
        />
      </div>
    </div>
  );
}
