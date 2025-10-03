export default function UpgradeButton({ upgrade, onBuy }) {
  let efecto = "";

  switch (upgrade.tipo) {
    case "produccion":
      efecto = `+${upgrade.produccionExtra}/s`;
      break;
    case "multiplicador":
      efecto = `x${upgrade.multiplicador} producción`;
      break;
    case "descuento":
      efecto = `-${upgrade.descuento * 100}% costos`;
      break;
    case "bonus":
      efecto = `+${upgrade.bonusBase} base`;
      break;
    case "click": // 🔹 NUEVO
      efecto = `+${upgrade.clickExtra} por click`;
      break;
    default:
      efecto = "";
  }

  return (
    <div style={{ margin: "10px" }}>
      <button onClick={onBuy} style={{
        background: "linear-gradient(180deg, #0f0, #0c0)",
        color: "#000",
        fontWeight: "bold",
        border: "2px solid #0ff",
        borderRadius: "10px",
        padding: "12px 20px",
        margin: "10px",
        cursor: "pointer",
        textShadow: "1px 1px 2px #000"
      }}>
        {efecto}
      </button>
    </div>
  );
}
