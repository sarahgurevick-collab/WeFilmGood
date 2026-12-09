"use client";

import { useState } from "react";

/**
 * L'affiche d'un film préféré (09/12/2026) : l'image quand la base en a
 * une, sinon une carte au même format avec le titre. Sert dans « Mon
 * profil » (fond blanc) et sur la fiche du CinéFan (fond noir).
 */
export default function AffichePreferee({ id, titre, avecAffiche, sombre = false }: { id: string; titre: string; avecAffiche: boolean; sombre?: boolean }) {
  const [sansImage, setSansImage] = useState(!avecAffiche);
  const cadre = {
    display: "flex",
    width: "100%",
    aspectRatio: "2 / 3",
    borderRadius: 8,
    overflow: "hidden",
    background: sombre ? "#1c1c1c" : "#f1f1f1",
    border: `1px solid ${sombre ? "#333" : "#ddd"}`,
    color: sombre ? "#fff" : "#111",
    alignItems: "flex-end",
    padding: sansImage ? 8 : 0,
    fontSize: 12,
    lineHeight: 1.3,
    boxSizing: "border-box",
  } as const;
  return (
    <span style={cadre} title={titre}>
      {sansImage ? (
        titre
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/films/affiche-prefere?id=${id}`}
          alt={titre}
          loading="lazy"
          onError={() => setSansImage(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      )}
    </span>
  );
}
