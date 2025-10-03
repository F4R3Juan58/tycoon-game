import { useState, useEffect, useMemo } from "react";
import upgradesData from "../data/upgrades.json";
import achievementsData from "../data/achievements.json";
import UpgradeButton from "./UpgradeButton";
import Stats from "./Stats";
import Achievements from "./Achievements";
import { db } from "../db";

export default function Game() {
  // --- Estado principal ---
  const [dinero, setDinero] = useState(0);
  const [produccion, setProduccion] = useState(1);
  const [clickPower, setClickPower] = useState(1);
  const [compras, setCompras] = useState({});
  const [upgrades, setUpgrades] = useState([...upgradesData]);
  const [prestigio, setPrestigio] = useState(0);

  // Logros de esta run y logros archivados (tras prestigio ya no se muestran)
  const [unlockedAchievements, setUnlockedAchievements] = useState([]);
  const [archivedAchievements, setArchivedAchievements] = useState([]);
  const [clicks, setClicks] = useState(0);

  // Tabs: clicks | mejoras | logros | ajustes
  const [tab, setTab] = useState("clicks");

  // --- Cargar progreso ---
  useEffect(() => {
    const loadData = async () => {
      const saved = await db.progreso.get(1);
      if (saved) {
        setDinero(saved.dinero ?? 0);
        setProduccion(saved.produccion ?? 1);
        setClickPower(saved.clickPower ?? 1);
        setCompras(saved.compras ?? {});
        setUpgrades(saved.upgrades ?? upgradesData);
        setPrestigio(saved.prestigio ?? 0);
        setUnlockedAchievements(saved.unlockedAchievements ?? []);
        setArchivedAchievements(saved.archivedAchievements ?? []);
      }
    };
    loadData();
  }, []);

  // --- Guardar progreso ---
  useEffect(() => {
    const saveData = async () => {
      await db.progreso.put({
        id: 1,
        dinero,
        produccion,
        clickPower,
        compras,
        upgrades,
        prestigio,
        unlockedAchievements,
        archivedAchievements,
      });
    };
    saveData();
  }, [
    dinero,
    produccion,
    clickPower,
    compras,
    upgrades,
    prestigio,
    unlockedAchievements,
    archivedAchievements,
  ]);

  // --- Coste de prestigio creciente ---
  const nextPrestigeCost = useMemo(() => {
    const base = 10000; // ¡ajustable!
    const factor = 1.7; // ¡ajustable! sube dificultad por prestigio
    return Math.floor(base * Math.pow(factor, prestigio));
  }, [prestigio]);

  // --- Progreso visual hacia el prestigio ---
  const prestigeProgress = Math.max(
    0,
    Math.min(100, Math.floor((dinero / nextPrestigeCost) * 100))
  );

  // --- Producción automática (entera) con bonus de prestigio ---
  useEffect(() => {
    const interval = setInterval(() => {
      const bonus = 1 + prestigio * 0.1; // +10% por punto
      setDinero((d) => Math.floor(d + Math.floor(produccion * bonus)));
    }, 1000);
    return () => clearInterval(interval);
  }, [produccion, prestigio]);

  // --- Click manual usando clickPower (entero) ---
  const generarClick = () => {
    setDinero((d) => Math.floor(d + clickPower));
    setClicks((c) => c + 1);
  };

  // --- Comprar mejora (incluye escalado de coste y tipo "click") ---
  const comprarMejora = (upgrade) => {
    if (dinero >= upgrade.costo) {
      setDinero((d) => Math.floor(d - upgrade.costo));

      switch (upgrade.tipo) {
        case "produccion":
          setProduccion((p) => p + (upgrade.produccionExtra || 0));
          break;
        case "multiplicador":
          setProduccion((p) => Math.floor(p * (upgrade.multiplicador || 1)));
          break;
        case "descuento":
          setUpgrades((prev) =>
            prev.map((up) =>
              up.id !== upgrade.id
                ? {
                    ...up,
                    costo: Math.floor(
                      up.costo * (1 - (upgrade.descuento || 0))
                    ),
                  }
                : up
            )
          );
          break;
        case "bonus":
          setProduccion((p) => p + (upgrade.bonusBase || 0));
          break;
        case "click":
          setClickPower((c) => c + (upgrade.clickExtra || 0));
          break;
        default:
          break;
      }

      setCompras((prev) => ({
        ...prev,
        [upgrade.id]: (prev[upgrade.id] || 0) + 1,
      }));

      // Escalado del coste de la mejora comprada
      setUpgrades((prev) =>
        prev.map((up) =>
          up.id === upgrade.id
            ? {
                ...up,
                costo: Math.floor(up.costo * (up.escalado || 1.15)),
              }
            : up
        )
      );
    }
  };

  // --- Verificar logros de la run y aplicar recompensas ---
  useEffect(() => {
    let nuevos = [];

    // Solo evaluamos logros que NO estén archivados y NO estén desbloqueados aún
    const elegibles = achievementsData.filter(
      (a) => !archivedAchievements.includes(a.id) && !unlockedAchievements.includes(a.id)
    );

    elegibles.forEach((a) => {
      let cumplido = false;

      switch (a.tipo) {
        case "dineroClick":
          if (clicks >= a.meta) cumplido = true;
          break;
        case "dineroTotal":
          if (dinero >= a.meta) cumplido = true;
          break;
        case "compra":
          if ((compras[a.objetivo] || 0) >= a.meta) cumplido = true;
          break;
        default:
          break;
      }

      if (cumplido) {
        nuevos.push(a.id);

        // Recompensas
        if (a.recompensa) {
          if (a.recompensa.dinero) {
            setDinero((d) => Math.floor(d + a.recompensa.dinero));
          }
          if (a.recompensa.produccion) {
            setProduccion((p) => p + a.recompensa.produccion);
          }
          if (a.recompensa.prestigio) {
            setPrestigio((pr) => pr + a.recompensa.prestigio);
          }
        }

        // Aviso simple (puedes cambiar a toast)
        alert(`🏆 Logro desbloqueado: ${a.nombre}! 🎉`);
      }
    });

    if (nuevos.length > 0) {
      setUnlockedAchievements((prev) => [...prev, ...nuevos]);
    }
  }, [dinero, compras, clicks, archivedAchievements, unlockedAchievements]);

  // --- Exportar / Importar ---
  const exportarProgreso = () => {
    const data = {
      dinero,
      produccion,
      clickPower,
      compras,
      upgrades,
      prestigio,
      unlockedAchievements,
      archivedAchievements,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "progreso-tycoon.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importarProgreso = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const text = await file.text();
    try {
      const data = JSON.parse(text);
      setDinero(Math.floor(data.dinero ?? 0));
      setProduccion(data.produccion ?? 1);
      setClickPower(data.clickPower ?? 1);
      setCompras(data.compras ?? {});
      setUpgrades(data.upgrades ?? upgradesData);
      setPrestigio(data.prestigio ?? 0);
      setUnlockedAchievements(data.unlockedAchievements ?? []);
      setArchivedAchievements(data.archivedAchievements ?? []);

      await db.progreso.put({
        id: 1,
        dinero: Math.floor(data.dinero ?? 0),
        produccion: data.produccion ?? 1,
        clickPower: data.clickPower ?? 1,
        compras: data.compras ?? {},
        upgrades: data.upgrades ?? upgradesData,
        prestigio: data.prestigio ?? 0,
        unlockedAchievements: data.unlockedAchievements ?? [],
        archivedAchievements: data.archivedAchievements ?? [],
      });
    } catch (err) {
      alert("Error al importar el archivo. Verifica que sea un JSON válido.");
    }
  };

  // --- Prestigio escalado: archiva logros y resetea run. Botón solo si hay dinero suficiente ---
  const hacerPrestigio = async () => {
    if (dinero >= nextPrestigeCost) {
      // Sumar 1 punto de prestigio
      setPrestigio((p) => p + 1);

      // Archivar logros conseguidos en esta run
      setArchivedAchievements((prev) => [
        ...new Set([...prev, ...unlockedAchievements]),
      ]);

      // Reset de la run
      setDinero(0);
      setProduccion(1);
      setClickPower(1);
      setCompras({});
      setUpgrades([...upgradesData]);
      setUnlockedAchievements([]);
      setClicks(0);

      const currentArchived = [
        ...new Set([...archivedAchievements, ...unlockedAchievements]),
      ];

      await db.progreso.put({
        id: 1,
        dinero: 0,
        produccion: 1,
        clickPower: 1,
        compras: {},
        upgrades: [...upgradesData],
        prestigio: prestigio + 1,
        unlockedAchievements: [],
        archivedAchievements: currentArchived,
      });
    }
  };

  return (
    <div className="shell">
      {/* Cabecera / Estado */}
      <div className="header">
        <div className="brand">💰 Tycoon Game</div>

        <div className="status-bar">
          <span className="badge">💵 <b>{Math.floor(dinero).toLocaleString()}</b></span>
          <span className="badge">⚡ Prod/s: <b>{produccion}</b></span>
          <span className="badge">💥 Click: <b>{clickPower}</b></span>
          <span className="badge">🔥 Prestigio: <b>{prestigio}</b> (+{prestigio * 10}%)</span>
          <span className="badge">🔄 Coste: <b>{nextPrestigeCost.toLocaleString()}</b></span>
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button className={`tab ${tab==='clicks'?'tab--active':''}`} onClick={()=>setTab('clicks')}>👆 Clicks</button>
          <button className={`tab ${tab==='mejoras'?'tab--active':''}`} onClick={()=>setTab('mejoras')}>🛠️ Mejoras</button>
          <button className={`tab ${tab==='logros'?'tab--active':''}`} onClick={()=>setTab('logros')}>🏆 Logros</button>
          <button className={`tab ${tab==='ajustes'?'tab--active':''}`} onClick={()=>setTab('ajustes')}>⚙️ Ajustes</button>
        </div>
      </div>

      {/* CONTENIDO POR PESTAÑA */}
      {tab === "clicks" && (
        <div className="card center">
          

          {/* Botón de click manual */}
          <button className="btn btn--primary btn--wide btn-click" onClick={generarClick}>
            {clickPower}
          </button>

          {/* Progreso hacia el próximo prestigio (siempre visible) */}
          <div className="prestige" aria-label="Progreso de prestigio">
            <div className="prestige__row">
              <span>Siguiente prestigio</span>
              <span>
                {Math.min(dinero, nextPrestigeCost).toLocaleString()} / {nextPrestigeCost.toLocaleString()} 💵
                &nbsp;({prestigeProgress}%)
              </span>
            </div>
            <div
              className="prestige__bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={prestigeProgress}
            >
              <div
                className="prestige__fill"
                style={{ width: `${prestigeProgress}%` }}
                data-full={prestigeProgress >= 100}
              />
            </div>
          </div>

          {/* Botón de prestigio SOLO si ya se alcanza el coste */}
          {dinero >= nextPrestigeCost && (
            <div style={{ marginTop: "16px" }}>
              <button className="btn btn--warning btn--wide" onClick={hacerPrestigio}>
                🔄 Hacer Prestigio
              </button>
              <p style={{ marginTop: "6px", color: "var(--muted)" }}>
                Reinicia tu progreso y gana +10% producción permanente 🔥
              </p>
            </div>
          )}
        </div>
      )}

      {tab === "mejoras" && (
  <div className="card">
    <h2>Mejoras</h2>
    <div className="row" style={{ alignItems: "flex-start" }}>
      
      {/* Columna izquierda: mejoras disponibles */}
      <div className="upgrades" style={{ flex: 2 }}>
        {upgrades.map((up) => (
          <div key={up.id} className="upgrade">
            <div className="upgrade__title">
              {up.nombre} ({compras[up.id] || 0})
            </div>
            <div className="upgrade__meta">
              Costo: {up.costo.toLocaleString()} 💵
            </div>
            <UpgradeButton upgrade={up} onBuy={() => comprarMejora(up)} />
          </div>
        ))}
      </div>

      {/* Columna derecha: mejoras compradas */}
      <div style={{ flex: 1, marginLeft: "16px" }}>
        <h3>Compradas</h3>
        {upgrades.map((up) => (
          <p key={up.id} style={{ margin: "6px 0" }}>
            {up.nombre}: <strong>{compras[up.id] || 0}</strong>
          </p>
        ))}
      </div>
    </div>
  </div>
)}


      {tab === "logros" && (
        <div className="card">
          <h2>Logros</h2>
          <Achievements
            achievements={achievementsData.filter((a) => !archivedAchievements.includes(a.id))}
            unlocked={unlockedAchievements}
          />
          {archivedAchievements.length > 0 && (
            <p style={{ opacity: 0.7, marginTop: 8 }}>
              (Algunos logros ya no se muestran porque se retiraron tras hacer prestigio)
            </p>
          )}
        </div>
      )}

      {tab === "ajustes" && (
        <div className="card">
          <h2>Ajustes</h2>
          <div className="settings">
            <button className="btn" onClick={exportarProgreso}>📤 Exportar Progreso</button>
            <label className="btn" style={{display:'inline-block', textAlign:'center', cursor:'pointer'}}>
              📥 Importar Progreso
              <input type="file" accept="application/json" onChange={importarProgreso} style={{ display:'none' }} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
