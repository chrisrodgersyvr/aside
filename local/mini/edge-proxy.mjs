import net from "node:net";

const routes = [
	{ listen: 9100, target: 9102 },
	{ listen: 8125, target: 8126 },
];

for (const { listen, target } of routes) {
	net
		.createServer((client) => {
			const upstream = net.connect(target, "127.0.0.1");
			client.pipe(upstream);
			upstream.pipe(client);
			const close = () => {
				client.destroy();
				upstream.destroy();
			};
			client.on("error", close);
			upstream.on("error", close);
			client.on("close", close);
			upstream.on("close", close);
		})
		.listen(listen, "0.0.0.0", () => console.log(`forwarding :${listen} to 127.0.0.1:${target}`));
}
