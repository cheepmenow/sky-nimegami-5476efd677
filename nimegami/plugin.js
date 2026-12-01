(function () {
    'use strict';

    /**
     * Nimegami (https://nimegami.id) provider for SkyStream (Sky Gen 2).
     *
     * Listing pages are server-rendered (<article class="anime-card">).
     * Detail pages stream their data as Next.js RSC chunks (self.__next_f),
     * which contain a flat "links" array with every episode's media ids and
     * playUrl. Opening a playUrl renders a player whose <main id="player">
     * carries the final direct MP4 in data-src.
     */

    var BASE = (manifest && manifest.baseUrl ? String(manifest.baseUrl) : 'https://nimegami.id').replace(/\/+$/, '');
    var UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    var PLACEHOLDER = 'https://placehold.co/400x600.png?text=Nimegami';
    var linkCache = {};

    // ------------------------------------------------------------------ helpers

    function abs(p) {
        if (!p) return '';
        if (/^https?:\/\//i.test(p)) return p;
        return BASE + (p.charAt(0) === '/' ? '' : '/') + p;
    }

    function decode(s) {
        return String(s === null || s === undefined ? '' : s)
            .replace(/&amp;/gi, '&').replace(/&#039;|&#x27;/gi, "'")
            .replace(/&quot;/gi, '"').replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>').replace(/&nbsp;/gi, ' ')
            .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); });
    }

    function stripTags(s) {
        if (!s) return '';
        return decode(String(s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
    }

    function matchOne(str, re, idx) {
        var m = re.exec(String(str || ''));
        return m && m[idx || 1] ? m[idx || 1] : '';
    }

    /** Native http_get with a fetch() fallback for plain Node test harnesses. */
    function getText(url, headers) {
        return new Promise(function (resolve) {
            var h = { 'User-Agent': UA, 'Referer': BASE + '/' }, k;
            for (k in (headers || {})) {
                if (Object.prototype.hasOwnProperty.call(headers, k)) h[k] = headers[k];
            }
            var done = false;
            function finish(b) {
                if (done) return;
                done = true;
                resolve(b === null || b === undefined ? '' : String(b));
            }
            try {
                if (typeof http_get === 'function') {
                    var ret = http_get(url, h, function (r) {
                        finish(r && r.body !== undefined ? r.body : (typeof r === 'string' ? r : ''));
                    });
                    if (ret && typeof ret.then === 'function') {
                        ret.then(function (r) {
                            finish(r && r.body !== undefined ? r.body : (typeof r === 'string' ? r : ''));
                        }).catch(function () { finish(''); });
                    } else if (ret && ret.body !== undefined) {
                        finish(ret.body);
                    }
                } else if (typeof fetch === 'function') {
                    fetch(url, { headers: h }).then(function (r) {
                        return r.text();
                    }).then(finish).catch(function () { finish(''); });
                } else {
                    finish('');
                }
            } catch (e) {
                finish('');
            }
        });
    }

    // ------------------------------------------------------------------ listing

    function posterFrom(block) {
        var src = matchOne(block, /<img[^>]+src="([^"]+)"/);
        if (!src) return PLACEHOLDER;
        var inner = matchOne(src, /[?&]url=([^&]+)/);
        if (inner) {
            try { src = decodeURIComponent(inner); } catch (e) { /* keep original */ }
        }
        return abs(decode(src));
    }

    function parseCards(html, limit) {
        var out = [], seen = {};
        var parts = String(html || '').split(/<article\s+class="anime-card/);
        for (var i = 1; i < parts.length; i++) {
            var b = parts[i].slice(0, 6000);
            var href = matchOne(b, /<a\s+class="poster-link"[^>]*href="([^"]+)"/) ||
                matchOne(b, /<a\s+class="card-title"[^>]*href="([^"]+)"/);
            if (!href || !/^\/[a-z0-9][a-z0-9-]*\/$/i.test(href)) continue;
            var title = stripTags(matchOne(b, /<a\s+class="card-title"[^>]*>([\s\S]*?)<\/a>/) ||
                matchOne(b, /aria-label="Lihat\s+([^"]+)"/));
            if (!title) continue;
            var url = abs(href);
            if (seen[url]) continue;
            seen[url] = 1;

            var meta = matchOne(b, /<p\s+class="card-meta">([\s\S]*?)<\/p>/);
            var year = matchOne(meta, /^(\d{4})/);
            var genre = stripTags(String(meta || '').replace(/^\d{4}\s*/, ''));
            var d = {
                title: title,
                url: url,
                posterUrl: posterFrom(b),
                type: 'anime',
                status: /ongoing-badge/.test(b) ? 'ongoing' : 'finished',
                headers: { 'Referer': BASE + '/' }
            };
            if (year) d.releaseDate = year;
            if (genre) d.genres = [genre];
            out.push(new MultimediaItem(d));
            if (out.length >= (limit || 20)) break;
        }
        return out;
    }

    function listingUrl(path, page) {
        if (!page || page < 2) return BASE + path;
        return BASE + path + (path.indexOf('?') === -1 ? '?' : '&') + 'page=' + page;
    }

    async function fetchListing(path, pages, limit) {
        var out = [], seen = {};
        for (var p = 1; p <= (pages || 1); p++) {
            var rows = parseCards(await getText(listingUrl(path, p)), limit);
            if (!rows.length) break;
            for (var i = 0; i < rows.length; i++) {
                if (!seen[rows[i].url]) {
                    seen[rows[i].url] = 1;
                    out.push(rows[i]);
                }
            }
            if (out.length >= limit) break;
        }
        return out.slice(0, limit);
    }

    async function getHome(cb) {
        try {
            var data = {};
            data['Trending'] = await fetchListing('/anime/?sort=popular', 1, 10);
            data['Rilis terbaru'] = await fetchListing('/anime/?sort=updated', 2, 30);
            data['Movie'] = await fetchListing('/movie/', 1, 20);
            data['Anime terbaik'] = await fetchListing('/anime/?sort=rating', 1, 20);
            cb({ success: true, data: data });
        } catch (e) {
            cb({ success: false, errorCode: 'HOME_ERROR', message: String((e && e.stack) || e) });
        }
    }

    // The app calls search(query, page, cb); the CLI calls search(query, cb).
    async function search(query, pageOrCb, cb) {
        var page = 1, done = cb;
        if (typeof pageOrCb === 'function') done = pageOrCb;
        else if (typeof pageOrCb === 'number') page = pageOrCb;
        if (typeof done !== 'function') done = function () { };
        try {
            var path = '/anime/?q=' + encodeURIComponent(query || '');
            if (page > 1) path += '&page=' + page;
            var html = await getText(BASE + path);
            done({ success: true, data: parseCards(html, 60) });
        } catch (e) {
            done({ success: false, errorCode: 'SEARCH_ERROR', message: String((e && e.stack) || e) });
        }
    }

    // ------------------------------------------------------------------ detail

    /** Decode Next.js RSC stream chunks into one plain string. */
    function rscText(html) {
        var re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g, m, out = '';
        while ((m = re.exec(String(html || ''))) !== null) {
            try { out += JSON.parse(m[1]); } catch (e) { /* skip bad chunk */ }
        }
        return out;
    }

    /** Flat media-link objects embedded in the detail page RSC payload.
     *  Ids may be 20-hex strings OR UUIDs, and movies use kind "movie"
     *  with playUrl paths like /streaming/movie_1/... . */
    function parseLinks(html) {
        var text = rscText(html), out = [];
        var re = /\{"id":"[^"]+"[^{}]*\}/g, m;
        while ((m = re.exec(text)) !== null) {
            try {
                var o = JSON.parse(m[0]);
                if (o && o.playUrl && (o.kind === 'episode' || o.kind === 'movie')) out.push(o);
            } catch (e) { /* skip */ }
        }
        return out;
    }

    async function linksFor(detailUrl) {
        if (linkCache[detailUrl]) return linkCache[detailUrl];
        var links = parseLinks(await getText(detailUrl));
        linkCache[detailUrl] = links;
        return links;
    }

    async function load(url, cb) {
        try {
            var detailUrl = abs(String(url || '').split('#')[0].split('?')[0]);
            var html = await getText(detailUrl);
            var links = parseLinks(html);
            linkCache[detailUrl] = links;

            var episodes = [], seen = {};
            var re = /<a\s+href="#episode_(?:movie_)?(\d+)"[^>]*>/g, m;
            while ((m = re.exec(html)) !== null) {
                var n = parseInt(m[1], 10);
                if (!n || seen[n]) continue;
                seen[n] = 1;
                episodes.push(new Episode({
                    name: 'Episode ' + n,
                    url: detailUrl + '#episode_' + n,
                    season: 1,
                    episode: n,
                    headers: { 'Referer': BASE + '/' }
                }));
            }
            // Some movie pages have no episode anchor but do have sources.
            for (var li = 0; li < links.length; li++) {
                var ln = parseInt(links[li].episode, 10);
                if (!ln || seen[ln]) continue;
                seen[ln] = 1;
                episodes.push(new Episode({
                    name: 'Episode ' + ln,
                    url: detailUrl + '#episode_' + ln,
                    season: 1,
                    episode: ln,
                    headers: { 'Referer': BASE + '/' }
                }));
            }
            episodes.sort(function (a, b) { return a.episode - b.episode; });

            var title = stripTags(matchOne(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
            var poster = matchOne(html, /<meta\s+property="og:image"[^>]+content="([^"]+)"/);
            var synopsis = stripTags(matchOne(html, /<h2[^>]*>Sinopsis<\/h2>\s*<p[^>]*>([\s\S]*?)<\/p>/));

            cb({
                success: true,
                data: new MultimediaItem({
                    title: title || 'Untitled',
                    url: detailUrl,
                    posterUrl: abs(poster) || PLACEHOLDER,
                    type: 'anime',
                    description: synopsis,
                    status: /<dt>Status<\/dt><dd>Tamat/.test(html) ? 'finished' : 'ongoing',
                    headers: { 'Referer': BASE + '/' },
                    episodes: episodes
                })
            });
        } catch (e) {
            cb({ success: false, errorCode: 'LOAD_ERROR', message: String((e && e.stack) || e) });
        }
    }

    // ------------------------------------------------------------------ streams

    async function fromStreamPage(playUrl, sourceName, quality) {
        var page = await getText(playUrl, { 'Referer': BASE + '/' });
        var src = matchOne(page, /<main[^>]*id="player"[^>]*data-src="([^"]+)"/) ||
            matchOne(page, /data-src="(https?:[^"]+)"/);
        if (!src) return [];
        src = decode(src);
        if (!/^https?:\/\//i.test(src)) return [];
        return [new StreamResult({
            url: src,
            source: sourceName,
            quality: quality || 'Auto',
            headers: { 'Referer': BASE + '/' }
        })];
    }

    async function loadStreams(url, cb) {
        try {
            var raw = String(url || '');
            var m = /(?:#episode_(?:movie_)?|[?&]ep(?:isode)?=|\/episode\/)(\d+)/i.exec(raw);
            var ep = m ? parseInt(m[1], 10) : 1;
            var detailUrl = abs(raw.split('#')[0].split('?')[0]);
            var links = await linksFor(detailUrl);

            var chosen = [], seen = {};
            for (var i = 0; i < links.length; i++) {
                var o = links[i];
                if ((o.kind !== 'episode' && o.kind !== 'movie') ||
                    String(o.episode) !== String(ep)) continue;
                if (o.mode !== 'embed' || !/^\//.test(o.playUrl)) continue;
                var q = o.quality || 'Auto';
                if (seen[q]) continue;
                seen[q] = 1;
                chosen.push(o);
            }

            var out = [];
            for (var j = 0; j < chosen.length && out.length < 12; j++) {
                var link = chosen[j];
                var srcs = await fromStreamPage(
                    abs(link.playUrl),
                    (link.provider || 'Nimegami') + ' ' + (link.quality || ''),
                    link.quality || 'Auto'
                );
                out = out.concat(srcs);
            }

            // Fallback: the Komikcast "Original" embed is a small player page
            // wrapping a proxied MP4. Only used when no direct source worked.
            if (!out.length) {
                for (var k = 0; k < links.length && out.length < 4; k++) {
                    var alt = links[k];
                    if ((alt.kind !== 'episode' && alt.kind !== 'movie') ||
                        String(alt.episode) !== String(ep)) continue;
                    if (alt.mode !== 'embed' || !/^https?:\/\//i.test(alt.playUrl)) continue;
                    var page = await getText(alt.playUrl, { 'Referer': BASE + '/' });
                    var src = decode(matchOne(page, /<video[^>]+src="([^"]+)"/));
                    if (/^https?:\/\//i.test(src)) {
                        out.push(new StreamResult({
                            url: src,
                            source: (alt.provider || 'Embed') + ' Original',
                            quality: 'Auto',
                            headers: { 'Referer': BASE + '/' }
                        }));
                    }
                }
            }

            cb({ success: true, data: out });
        } catch (e) {
            cb({ success: false, errorCode: 'STREAM_ERROR', message: String((e && e.stack) || e) });
        }
    }

    globalThis.getHome = getHome;
    globalThis.search = search;
    globalThis.load = load;
    globalThis.loadStreams = loadStreams;
})();
