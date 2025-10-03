import { useState, useEffect, useMemo } from "react";
import upgradesData from "../data/upgrades.json";
import achievementsData from "../data/achievements.json";
import UpgradeButton from "./UpgradeButton";
import Stats from "./Stats";
import Achievements from "./Achievements";
import { db } from "../db";
import { formatNumber } from "../utils/numberFormat";

const BULK_OPTIONS = ["1", "10", "100", "max"];

const simulatePurchase = (upgrade, quantity) => {
  const escalado = upgrade.escalado ?? 1.15;
  let cost = upgrade.costo;
  let totalCost = 0;

  for (let i = 0; i < quantity; i += 1) {
    totalCost += cost;
    cost = Math.floor(cost * escalado);
  }

  return { totalCost, nextCost: cost };
};

const calculateBulkPlan = (upgrade, mode, dineroDisponible) => {
  const escalado = upgrade.escalado ?? 1.15;

  if (mode === "max") {
    let totalCost = 0;
    let nextCost = upgrade.costo;
    let quantity = 0;

    while (dineroDisponible >= totalCost + nextCost) {
      totalCost += nextCost;
      quantity += 1;
      nextCost = Math.floor(nextCost * escalado);
    }

    return {
      quantityToBuy: quantity,
      canBuy: quantity > 0,
      totalCost: quantity > 0 ? totalCost : 0,
      requiredCost: totalCost,
      nextCost: quantity > 0 ? nextCost : upgrade.costo,
      affordableCount: quantity,
    };
  }

  const requested = Number(mode) || 1;
  const { totalCost: requiredCost, nextCost } = simulatePurchase(upgrade, requested);
  const canBuy = dineroDisponible >= requiredCost;

  let affordableCount = requested;
  if (!canBuy) {
    let runningTotal = 0;
    let cost = upgrade.costo;
    let count = 0;

    while (runningTotal + cost <= dineroDisponible) {
      runningTotal += cost;
      count += 1;
      cost = Math.floor(cost * escalado);
    }

    affordableCount = count;
  }

  return {
    quantityToBuy: canBuy ? requested : 0,
    canBuy,
    totalCost: canBuy ? requiredCost : 0,
    requiredCost,
    nextCost: canBuy ? nextCost : upgrade.costo,
    affordableCount,
  };
};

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
  const [bulkMode, setBulkMode] = useState("1");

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

  // --- Comprar mejora con compra múltiple ---
  const comprarMejora = (upgrade) => {
    const plan = calculateBulkPlan(upgrade, bulkMode, dinero);

    if (!plan.canBuy || plan.quantityToBuy === 0) {
      return;
    }

    const { quantityToBuy: quantity, totalCost, nextCost } = plan;

    setDinero((d) => Math.floor(d - totalCost));

    switch (upgrade.tipo) {
      case "produccion":
        setProduccion((p) => p + (upgrade.produccionExtra || 0) * quantity);
        break;
      case "multiplicador":
        setProduccion((p) => {
          let resultado = p;
          const multiplicador = upgrade.multiplicador || 1;
          for (let i = 0; i < quantity; i += 1) {
            resultado = Math.floor(resultado * multiplicador);
          }
          return resultado;
        });
        break;
      case "bonus":
        setProduccion((p) => p + (upgrade.bonusBase || 0) * quantity);
        break;
      case "click":
        setClickPower((c) => c + (upgrade.clickExtra || 0) * quantity);
        break;
      default:
        break;
    }

    setCompras((prev) => ({
      ...prev,
      [upgrade.id]: (prev[upgrade.id] || 0) + quantity,
    }));

    setUpgrades((prev) =>
      prev.map((up) => {
        if (up.id === upgrade.id) {
          return {
            ...up,
            costo: nextCost,
          };
        }

        if (upgrade.tipo === "descuento") {
          const descuento = upgrade.descuento || 0;
          if (descuento > 0) {
            let nuevoCosto = up.costo;
            for (let i = 0; i < quantity; i += 1) {
              nuevoCosto = Math.max(1, Math.floor(nuevoCosto * (1 - descuento)));
            }
            return { ...up, costo: nuevoCosto };
          }
        }

        return up;
      })
    );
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
          <span className="badge">💵 <b>{formatNumber(Math.floor(dinero), { useFloor: true })}</b></span>
          <span className="badge">⚡ <b>{produccion}</b></span>
          <span className="badge">💥 <b>{clickPower}</b></span>
          <span className="badge">🔥 <b>{prestigio}</b> (+{prestigio * 10}%)</span>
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
                {formatNumber(Math.min(dinero, nextPrestigeCost), { useFloor: true })} / {formatNumber(nextPrestigeCost, { useFloor: true })} 💵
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
          <div className="upgrade-card__header">
            <h2>Mejoras</h2>
            <div className="bulk-toggle" role="group" aria-label="Cantidad por compra">
              {BULK_OPTIONS.map((option) => {
                const isActive = bulkMode === option;
                const label = option === "max" ? "Max" : `x${option}`;
                return (
                  <button
                    key={option}
                    type="button"
                    className={`bulk-toggle__option ${isActive ? "bulk-toggle__option--active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setBulkMode(option)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row upgrades-layout">
            {/* Columna izquierda: mejoras disponibles */}
            <div className="upgrades upgrades-layout__list">
              {upgrades.map((up) => {
                const plan = calculateBulkPlan(up, bulkMode, dinero);
                const isMaxMode = bulkMode === "max";
                const costPreview = isMaxMode ? plan.totalCost : plan.requiredCost;
                const formattedCost = costPreview > 0 ? `${costPreview.toLocaleString()} 💵` : "—";
                const bulkLabel = isMaxMode ? `(${plan.affordableCount})` : `(${bulkMode})`;

                let secondaryText = "";
                if (isMaxMode) {
                  secondaryText = plan.canBuy
                    ? `Costo total: ${formattedCost}`
                    : "Sin fondos suficientes";
                } else {
                  secondaryText = plan.canBuy
                    ? `Costo total: ${formattedCost}`
                    : `Necesitas: ${formattedCost}`;
                }

                const disabledReason = plan.canBuy
                  ? ""
                  : !isMaxMode && plan.affordableCount > 0
                    ? ""
                    : "";

                return (
                  <div key={up.id} className="upgrade">
                    <div className="upgrade__title">
                      {up.nombre} ({compras[up.id] || 0})
                    </div>
                    <UpgradeButton
                      upgrade={up}
                      onBuy={() => comprarMejora(up)}
                      canBuy={plan.canBuy && plan.quantityToBuy > 0}
                      bulkLabel={bulkLabel}
                      secondaryText={secondaryText}
                      disabledReason={disabledReason}
                    />
                  </div>
                );
              })}
            </div>

          </div>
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



