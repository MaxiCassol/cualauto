module.exports = {
  apps: [{
    name: "cualauto",
    script: "server/index.js",
    instances: 1,
    exec_mode: "fork",
    env: { NODE_ENV: "production", PORT: 3000 },
    max_memory_restart: "300M",
    time: true
  }]
};
