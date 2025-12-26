const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const app = express();
const PORT = 3000;

app.use(express.static('public'));

let lastTargetUrl = '';

// The HTML for your floating search bar
const navBarHtml = `
<div id="p-nav" style="position:fixed; top:0; left:0; width:100%; height:45px; background:#1a1a1a; color:white; display:flex; align-items:center; justify-content:center; z-index:2147483647; font-family:sans-serif; border-bottom:1px solid #333; box-shadow: 0 2px 10px rgba(0,0,0,0.5);">
    <button onclick="window.location.href='/'" style="background:#333; color:white; border:none; padding:5px 12px; cursor:pointer; border-radius:4px; margin-right:10px;">Home</button>
    <input type="text" id="p-input" placeholder="Paste link and press Enter..." style="width:60%; padding:6px 12px; border-radius:4px; border:1px solid #444; background:#222; color:white; outline:none;">
    <button onclick="let v=document.getElementById('p-input').value; if(v) window.location.href='/proxy?url='+encodeURIComponent(v)" style="margin-left:10px; background:#007bff; color:white; border:none; padding:6px 15px; cursor:pointer; border-radius:4px; font-weight:bold;">GO</button>
</div>
<div style="height:45px; clear:both;"></div>
<script>
    // Allow pressing "Enter" in the search bar
    document.getElementById('p-input').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            let v = this.value;
            if(v) window.location.href = '/proxy?url=' + encodeURIComponent(v);
        }
    });
</script>
`;

app.get('/proxy', (req, res, next) => {
    let targetUrl = req.query.url;
    if (targetUrl) {
        if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;
        try { lastTargetUrl = new URL(targetUrl).origin; } catch (e) { return res.status(400).send("Invalid URL."); }
    }

    return createProxyMiddleware({
        target: targetUrl || lastTargetUrl,
        changeOrigin: true,
        followRedirects: true,
        pathRewrite: { '^/proxy': '' },
        onProxyRes: (proxyRes, req, res) => {
            // 1. Kill security headers that break things
            delete proxyRes.headers['content-security-policy'];
            delete proxyRes.headers['x-frame-options'];
            delete proxyRes.headers['content-security-policy-report-only'];

            // 2. Inject the Bar ONLY if it's an HTML page (not an image/script)
            const contentType = proxyRes.headers['content-type'] || '';
            if (contentType.includes('text/html')) {
                res.write(navBarHtml);
            }
        }
    })(req, res, next);
});

// Fast catch-all for background requests (CSS, JS, Images)
app.use((req, res, next) => {
    if (lastTargetUrl && req.url !== '/' && !req.url.startsWith('/proxy')) {
        return createProxyMiddleware({ 
            target: lastTargetUrl, 
            changeOrigin: true 
        })(req, res, next);
    }
    next();
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n=================================`);
    console.log(`PROXY LIVE: http://localhost:${PORT}`);
    console.log(`=================================\n`);
});