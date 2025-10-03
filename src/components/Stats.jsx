export default function Stats({ dinero, produccion, clickPower, prestigio }) {
  return (
    <div style={{
      background: "#222",
      border: "3px solid #0ff",
      borderRadius: "12px",
      padding: "15px",
      margin: "15px auto",
      width: "80%",
      boxShadow: "0 0 10px #0ff8"
    }}>
      <h2>📊 Estadísticas</h2>
      <p><strong>Dinero:</strong> {Math.floor(dinero).toLocaleString()} 💵</p>
      <p><strong>Producción:</strong> {produccion}/s ⚡</p>
      {typeof clickPower !== "undefined" && (
        <p><strong>Poder de Click:</strong> {clickPower} 💥</p>
      )}
      <p><strong>Prestigio:</strong> {prestigio} 🔥 (+{prestigio * 10}% producción)</p>
    </div>
  );
}
