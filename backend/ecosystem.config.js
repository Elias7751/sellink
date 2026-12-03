module.exports = {
  apps: [
    {
      name: 'sellink-api',
      script: 'src/server.js',
      instances: 'max', // تشغيل سيرفر على جميع أنوية المعالج (Cluster Mode)
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '350M', // إعادة تشغيل تلقائي عند تجاوز استهلاك الذاكرة 350 ميجابايت لحماية السيرفر
      env: {
        NODE_ENV: 'development'
      },
      env_production: {
        NODE_ENV: 'production'
      },
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
      merge_logs: true,
      time: true
    }
  ]
};
