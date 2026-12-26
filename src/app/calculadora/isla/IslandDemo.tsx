"use client";

import { useState } from "react";
import { GameIsland } from "@/components/island/GameIsland";
import type { GameConfig } from "@/lib/config/types";

export function IslandDemo({ games }: { games: GameConfig[] }) {
  const [round, setRound] = useState(0);
  const [has3d, setHas3d] = useState(true);
  if (!has3d) return <p className="wrap">Este navegador no puede mostrar la isla 3D.</p>;
  return (
    <div className="cz">
      <GameIsland
        key={round}
        games={games}
        chosen={games.filter((_, i) => i % 6 === 1).map((game) => game.id)}
        number="de prueba"
        phone="11 5555 5555"
        onRestart={() => setRound(round + 1)}
        onUnavailable={() => setHas3d(false)}
      />
    </div>
  );
}
