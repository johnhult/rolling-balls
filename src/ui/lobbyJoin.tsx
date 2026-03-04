import { useEffect, useState } from "react";
import { useGameStore } from "../store/useGameStore";
import { Button } from "../components/button";
import { Typography } from "../components/typography";
import { network, type LobbyPlayer } from "../network/network";
import clsx from "clsx";
import menuStyles from "./menu.module.scss";
import lobbyStyles from "./lobby.module.scss";
import { SLOT_COLORS } from "../game/gameConfig";

export function LobbyJoin() {
  const setScreen = useGameStore((s) => s.setScreen);
  const joinLobby = useGameStore((s) => s.joinLobby);
  const clearLobby = useGameStore((s) => s.clearLobby);
  const setGameCountdown = useGameStore((s) => s.setGameCountdown);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joined, setJoined] = useState(false);
  const [remotePlayers, setRemotePlayers] = useState<LobbyPlayer[]>([]);

  // Listen for lobby updates and the game-starting signal.
  // Registered unconditionally — the initial lobby-state arrives immediately
  // after joinLobby resolves, before the joined=true re-render would fire.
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
        setGameCountdown(event.countdown);
        setScreen("game");
      } else if (event.type === "lobby-dissolved") {
        clearLobby();
        setScreen("menu");
      }
    });
  }, [setScreen]);

  async function handleJoin() {
    const trimmed = code.trim().toLowerCase();
    if (!trimmed) {
      setError("Paste a code first, friend.");
      return;
    }
    setError("");
    try {
      await network.joinLobby(trimmed);
      joinLobby(trimmed);
      setJoined(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join lobby.");
    }
  }

  function handleLeave() {
    network.leaveLobby();
    clearLobby();
    setJoined(false);
    setRemotePlayers([]);
    setScreen("private-match");
  }

  if (joined) {
    return (
      <div className={menuStyles.overlay}>
        <div className={menuStyles.panel}>
          <Typography
            variant="display"
            as="h2"
            mb={"var(--space-sm)"}
            className={menuStyles.title}
          >
            Joined!
          </Typography>
          <Typography
            variant="display-sm"
            as="p"
            color="white"
            className={lobbyStyles.hint}
          >
            Waiting for the host to start…
          </Typography>

          {/* Player slots — current player highlighted above the rest */}
          {(() => {
            const myId = network.getSocketId();
            const me = remotePlayers.find((p) => p.id === myId);
            const mySlot = me?.slotIndex ?? -1;
            const otherSlots = ([0, 1, 2, 3] as const).filter(
              (s) => s !== mySlot,
            );
            return (
              <>
                {/* "You" box */}
                {me && (
                  <div className={lobbyStyles.mySlotRow}>
                    <div
                      className={clsx(
                        lobbyStyles.slot,
                        lobbyStyles.mySlot,
                        lobbyStyles.slotFilled,
                        lobbyStyles[`slotColor${mySlot}`],
                      )}
                    >
                      <span className={lobbyStyles.slotDot} />
                      <Typography variant="label-sm" as="span">
                        You (Player {mySlot + 1})
                      </Typography>
                    </div>
                  </div>
                )}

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
                          player
                            ? lobbyStyles.slotFilled
                            : lobbyStyles.slotEmpty,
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
            <Typography
              variant="body-sm"
              as="span"
              className={lobbyStyles.waiting}
            >
              {remotePlayers.length} / 4 players in lobby
            </Typography>
          </div>

          <Button
            style={{ marginTop: "var(--space-md)" }}
            color="darkWine"
            label="← Leave"
            onClick={handleLeave}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={menuStyles.overlay}>
      <div className={menuStyles.panel}>
        <Typography variant="display" as="h2" className={menuStyles.title}>
          Join Match
        </Typography>
        <Typography variant="display-sm" as="p" className={lobbyStyles.hint}>
          Enter the code your friend generated
        </Typography>
        <div style={{ margin: "var(--space-sm) 0", width: "100%" }}>
          <input
            className={clsx(lobbyStyles.code, lobbyStyles.input)}
            type="text"
            placeholder="soggy-velociraptor-accordion"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            spellCheck={false}
            autoComplete="off"
          />
        </div>
        {error && (
          <Typography variant="error" as="p" className={lobbyStyles.error}>
            {error}
          </Typography>
        )}
        <Button label="Join" color="orange" onClick={handleJoin} />
        <Button
          style={{ marginTop: "var(--space-md)" }}
          color="darkWine"
          label="← Back"
          onClick={() => setScreen("private-match")}
        />
      </div>
    </div>
  );
}
