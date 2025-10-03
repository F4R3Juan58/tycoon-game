export default function Achievements({ achievements, unlocked }) {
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
      <h2>🏆 Logros</h2>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {achievements.map((a) => {
          let recompensa = "";
          if (a.recompensa) {
            if (a.recompensa.dinero) recompensa += ` +${a.recompensa.dinero} 💵`;
            if (a.recompensa.produccion) recompensa += ` +${a.recompensa.produccion} ⚡`;
            if (a.recompensa.prestigio) recompensa += ` +${a.recompensa.prestigio} 🔥`;
          }
          return (
            <li 
              key={a.id} 
              style={{
                margin: "5px 0",
                color: unlocked.includes(a.id) ? "green" : "red",
                fontWeight: unlocked.includes(a.id) ? "bold" : "normal"
              }}
            >
              {unlocked.includes(a.id) ? "✅" : "❌"} {a.nombre} - {a.descripcion}
              {recompensa && <span style={{ color: "gold" }}> | Recompensa: {recompensa}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
