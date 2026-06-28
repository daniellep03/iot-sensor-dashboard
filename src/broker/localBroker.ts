import Aedes from "aedes";
import { createServer } from "net";

/**
 * Local MQTT broker for offline development/testing.
 * For the real demo, set MQTT_URL=mqtt://mqtt.uvucs.org:1883 and skip this.
 */
const PORT = Number(process.env.MQTT_BROKER_PORT) || 1883;
const aedes = new Aedes();
const server = createServer(aedes.handle);

server.listen(PORT, () => {
  console.log(`[broker] local aedes MQTT broker listening on port ${PORT}`);
});

aedes.on("client", (client) => console.log(`[broker] client connected: ${client.id}`));
aedes.on("clientDisconnect", (client) => console.log(`[broker] client disconnected: ${client.id}`));
