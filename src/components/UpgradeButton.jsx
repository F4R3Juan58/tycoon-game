export default function UpgradeButton({
  upgrade,
  onBuy,
  canBuy,
  bulkLabel,
  secondaryText,
  disabledReason,
}) {
  let efecto = "";

  switch (upgrade.tipo) {
    case "produccion":
      efecto = `+${upgrade.produccionExtra}/s`;
      break;
    case "multiplicador":
      efecto = `x${upgrade.multiplicador} producción`;
      break;
    case "descuento":
      efecto = `-${(upgrade.descuento || 0) * 100}% costos`;
      break;
    case "bonus":
      efecto = `+${upgrade.bonusBase} base`;
      break;
    case "click":
      efecto = `+${upgrade.clickExtra} por click`;
      break;
    default:
      efecto = "Mejora";
  }

  const buttonClass = `upgrade-button ${canBuy ? "upgrade-button--ready" : "upgrade-button--locked"}`;

  return (
    <button
      type="button"
      className={buttonClass}
      onClick={onBuy}
      disabled={!canBuy}
      aria-disabled={!canBuy}
      aria-label={`Comprar ${bulkLabel} de ${upgrade.nombre}`}
    >
      <span className="upgrade-button__effect">{efecto} {bulkLabel}</span>
      <span className="upgrade-button__cost">{secondaryText}</span>
      {!canBuy && disabledReason ? (
        <span className="upgrade-button__hint">{disabledReason}</span>
      ) : null}
    </button>
  );
}
