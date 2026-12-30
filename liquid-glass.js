/**
 * Liquidify — Optical Liquid Glass Refraction Engine
 * Physically-modelled Snell's Law refraction + dynamic SVG displacement filter.
 *
 * Usage (Auto):
 *   <div class="liquid-glass" data-liquid-glass data-radius="32" data-frost="2.5"></div>
 *
 * Usage (JS API):
 *   const glass = LiquidGlass.create(element, { radius: 32, chromatic: 0.4 });
 *   glass.setOptions({ bevelWidth: 28, lensDepth: 56 });
 *   glass.destroy();
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LiquidGlass = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var IOR = 1.5;              // Refractive index of glass
  var SAMPLES = 128;          // Profile resolution slices

  var DEFAULTS = {
    radius: 48,
    frost: 2.5,
    tint: 0.1,
    scaleMultiplier: 1.3,
    bevelWidth: 17,
    lensDepth: 82,
    chromatic: 0.4,
    zoom: 1.1,
    lightAngle: 48,
    lightIntensity: 0.7,
    saturate: 1.55,
    mode: 'dark'
  };

  function squircleProfile(x) {
    return Math.pow(1 - Math.pow(1 - x, 4), 0.25);
  }

  function computeRefractionProfile(rimWidth, lensHeight) {
    var table = new Float32Array(SAMPLES);
    for (var i = 0; i < SAMPLES; i++) {
      var t = (i + 0.5) / SAMPLES;
      var dt = 0.5 / SAMPLES;
      var slope =
        ((squircleProfile(Math.min(1, t + dt)) - squircleProfile(Math.max(0, t - dt))) / (2 * dt)) *
        (lensHeight / rimWidth);
      var surfaceAngle = Math.atan(slope);
      var refractedAngle = Math.asin(Math.sin(surfaceAngle) / IOR);
      table[i] = lensHeight * squircleProfile(t) * Math.tan(surfaceAngle - refractedAngle);
    }
    return table;
  }

  var mapCache = new Map();

  function generateMaps(width, height, radius, dpr, bevelWidth, lensDepth, chromatic, zoom, lightAngle, lightIntensity) {
    if (!width || !height) return null;
    dpr = Math.min(dpr || window.devicePixelRatio || 1, 2);
    bevelWidth = Math.max(2, bevelWidth == null ? DEFAULTS.bevelWidth : bevelWidth);
    lensDepth = Math.max(5, lensDepth == null ? DEFAULTS.lensDepth : lensDepth);
    chromatic = Math.max(0, Math.min(1, chromatic == null ? DEFAULTS.chromatic : chromatic));
    zoom = Math.max(1, zoom == null ? DEFAULTS.zoom : zoom);
    lightAngle = lightAngle == null ? DEFAULTS.lightAngle : lightAngle;
    lightIntensity = Math.max(0, lightIntensity == null ? DEFAULTS.lightIntensity : lightIntensity);

    var lightRad = (lightAngle * Math.PI) / 180;
    var lightX = Math.cos(lightRad);
    var lightY = Math.sin(lightRad);

    var key = [
      Math.round(width), Math.round(height), radius, dpr,
      bevelWidth, lensDepth, chromatic.toFixed(2), zoom.toFixed(2),
      Math.round(lightAngle), lightIntensity.toFixed(2)
    ].join('x');

    if (mapCache.has(key)) {
      var cached = mapCache.get(key);
      mapCache.delete(key);
      mapCache.set(key, cached);
      return cached;
    }

    var w = Math.max(1, Math.round(width * dpr));
    var h = Math.max(1, Math.round(height * dpr));
    var r = Math.min(radius * dpr, w / 2, h / 2);
    var maxRim = Math.min(w / 2, h / 2);
    var rim = Math.min(bevelWidth * dpr, maxRim);

    var profile = computeRefractionProfile(rim, lensDepth * dpr);
    var maxEdgeDisp = 0;
    for (var p = 0; p < profile.length; p++) {
      if (profile[p] > maxEdgeDisp) maxEdgeDisp = profile[p];
    }
    maxEdgeDisp = maxEdgeDisp || 1;

    var zoomPull = 1 - 1 / zoom; // 0 when zoom=1, >0 magnifies inward from center
    var maxZoomDisp = Math.max(w / 2, h / 2) * zoomPull;
    var maxTotalDisp = Math.max(maxEdgeDisp, maxEdgeDisp + maxZoomDisp) || 1;

    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });

    var dispData = ctx.createImageData(w, h);
    var specData = ctx.createImageData(w, h);
    dispData.data.fill(128);

    var dData = dispData.data;
    var sData = specData.data;

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        dData[idx + 3] = 255;

        var ux = x + 0.5 - w / 2;
        var uy = y + 0.5 - h / 2;
        var mx = Math.abs(ux) - (w / 2 - r);
        var my = Math.abs(uy) - (h / 2 - r);

        var dist = 0;
        var nx = 0;
        var ny = 0;

        if (mx > 0 && my > 0) {
          var len = Math.hypot(mx, my);
          dist = r - len;
          nx = (Math.sign(ux) * mx) / len;
          ny = (Math.sign(uy) * my) / len;
        } else if (mx > my) {
          dist = r - mx;
          nx = Math.sign(ux);
          ny = 0;
        } else {
          dist = r - my;
          nx = 0;
          ny = Math.sign(uy);
        }

        if (dist < 0) continue;

        // Radial magnification across entire interior
        var dispX = -ux * zoomPull;
        var dispY = -uy * zoomPull;

        // Add Snell bevel refraction + specular rim only inside rim width
        if (dist < rim) {
          var pPos = (dist / rim) * (SAMPLES - 1);
          var p0 = Math.floor(pPos);
          var p1 = Math.min(SAMPLES - 1, p0 + 1);
          var pFrac = pPos - p0;
          var edgeMag = profile[p0] + (profile[p1] - profile[p0]) * pFrac;

          dispX -= nx * edgeMag;
          dispY -= ny * edgeMag;

          // Directional key light + opposite internal bounce rim highlight
          var dot = nx * lightX + ny * lightY;
          var keyHit = Math.pow(Math.max(0, dot), 3.0);
          var bounceHit = 0.5 * Math.pow(Math.max(0, -dot), 2.5);
          var spec = 0.18 + keyHit + bounceHit;
          var alpha = Math.min(255, spec * Math.exp(-dist / (2.0 * dpr)) * (0.65 * lightIntensity) * 255);

          // Smoothstep chromatic prism sheen scaled to bevel rim width
          var tEdge = Math.max(0, Math.min(1, 1 - dist / rim));
          var edgeFactor = tEdge * tEdge * (3 - 2 * tEdge);
          var prismAngle = nx * 0.7 + ny * 0.7;
          var prismIntensity = chromatic * edgeFactor;

          sData[idx] = Math.min(255, Math.max(0, Math.round(255 - prismAngle * prismIntensity * 90)));
          sData[idx + 1] = Math.min(255, Math.max(0, Math.round(255 - Math.abs(prismAngle) * prismIntensity * 50)));
          sData[idx + 2] = Math.min(255, Math.max(0, Math.round(255 + prismAngle * prismIntensity * 90)));
          sData[idx + 3] = Math.round(alpha);
        }

        dData[idx] = Math.min(255, Math.max(0, Math.round(128 + (dispX / maxTotalDisp) * 127)));
        dData[idx + 1] = Math.min(255, Math.max(0, Math.round(128 + (dispY / maxTotalDisp) * 127)));
      }
    }

    ctx.putImageData(dispData, 0, 0);
    var displacementUrl = canvas.toDataURL();

    ctx.putImageData(specData, 0, 0);
    var specularUrl = canvas.toDataURL();

    var result = {
      displacement: displacementUrl,
      specular: specularUrl,
      profile: profile,
      maxDisp: maxTotalDisp,
      edgeScale: (maxEdgeDisp / dpr) * (255 / 127),
      scale: (maxTotalDisp / dpr) * (255 / 127)
    };

    mapCache.set(key, result);
    if (mapCache.size > 25) {
      mapCache.delete(mapCache.keys().next().value);
    }

    return result;
  }

  var idCounter = 0;

  function createLiquidGlass(element, options) {
    options = Object.assign({}, DEFAULTS, options);

    var id = 'liquid-glass-' + (++idCounter);

    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'liquid-glass-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.style.width = '0';
    svg.style.height = '0';
    svg.style.pointerEvents = 'none';

    var tableValues = options.mode === 'light'
      ? '0.500 0.620 0.740 0.860 0.980'
      : '0.000 0.300 0.483 0.640 0.780';

    svg.innerHTML =
      '<filter id="' + id + '" color-interpolation-filters="sRGB">' +
        '<feGaussianBlur in="SourceGraphic" stdDeviation="' + options.frost + '" edgeMode="duplicate" result="frost"></feGaussianBlur>' +
        '<feImage href="" x="0" y="0" result="map"></feImage>' +
        '<feDisplacementMap in="frost" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dispR"></feDisplacementMap>' +
        '<feGaussianBlur in="dispR" stdDeviation="0" edgeMode="duplicate" result="blurR"></feGaussianBlur>' +
        '<feColorMatrix in="blurR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="redOnly"></feColorMatrix>' +
        '<feDisplacementMap in="frost" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dispG"></feDisplacementMap>' +
        '<feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="greenOnly"></feColorMatrix>' +
        '<feDisplacementMap in="frost" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="dispB"></feDisplacementMap>' +
        '<feGaussianBlur in="dispB" stdDeviation="0" edgeMode="duplicate" result="blurB"></feGaussianBlur>' +
        '<feColorMatrix in="blurB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blueOnly"></feColorMatrix>' +
        '<feComposite in="redOnly" in2="greenOnly" operator="arithmetic" k2="1" k3="1" result="rg"></feComposite>' +
        '<feComposite in="blueOnly" in2="rg" operator="arithmetic" k2="1" k3="1" result="lens"></feComposite>' +
        '<feColorMatrix in="lens" type="saturate" values="' + options.saturate + '"></feColorMatrix>' +
        '<feComponentTransfer result="glass">' +
          '<feFuncR type="table" tableValues="' + tableValues + '"></feFuncR>' +
          '<feFuncG type="table" tableValues="' + tableValues + '"></feFuncG>' +
          '<feFuncB type="table" tableValues="' + tableValues + '"></feFuncB>' +
        '</feComponentTransfer>' +
        '<feImage href="" x="0" y="0" result="rim"></feImage>' +
        '<feBlend in="rim" in2="glass" mode="screen"></feBlend>' +
      '</filter>';

    document.body.appendChild(svg);

    var filter = svg.querySelector('filter');
    var feBlur = filter.querySelector('feGaussianBlur');
    var feMapImg = filter.querySelector('feImage[result="map"]');
    var feDispR = filter.querySelector('feDisplacementMap[result="dispR"]');
    var feDispG = filter.querySelector('feDisplacementMap[result="dispG"]');
    var feDispB = filter.querySelector('feDisplacementMap[result="dispB"]');
    var feBlurR = filter.querySelector('feGaussianBlur[result="blurR"]');
    var feBlurB = filter.querySelector('feGaussianBlur[result="blurB"]');
    var feRimImg = filter.querySelector('feImage[result="rim"]');

    element.classList.add('liquid-glass-applied');
    element.style.borderRadius = options.radius + 'px';
    element.style.webkitBackdropFilter = 'url(#' + id + ')';
    element.style.backdropFilter = 'url(#' + id + ')';
    element.style.background = 'rgba(0, 0, 0, ' + options.tint + ')';
    element.style.setProperty('--lg-light-angle', (options.lightAngle + 90) + 'deg');
    element.style.setProperty('--lg-light-intensity', options.lightIntensity);
    element.style.boxShadow =
      '0 0 0 0.5px rgba(0,0,0,0.25), inset 0 0 0 0.5px rgba(255,255,255,0.12), 0 18px 50px rgba(0,0,0,0.5)';

    var ro = null;
    var resizeTimer = null;

    function update() {
      var rect = element.getBoundingClientRect();
      var w = Math.round(rect.width);
      var h = Math.round(rect.height);
      if (!w || !h) return;

      var maps = generateMaps(
        w, h, options.radius, window.devicePixelRatio || 1,
        options.bevelWidth, options.lensDepth, options.chromatic,
        options.zoom, options.lightAngle, options.lightIntensity
      );
      if (!maps) return;

      feBlur.setAttribute('stdDeviation', options.frost);
      feMapImg.setAttribute('href', maps.displacement);
      feMapImg.setAttribute('width', w);
      feMapImg.setAttribute('height', h);

      var baseScale = maps.scale * options.scaleMultiplier;
      var edgeBase = (maps.edgeScale || maps.scale) * options.scaleMultiplier;
      var chroma = options.chromatic || 0;
      var chromaDelta = edgeBase * chroma * 0.16;
      var chromaFeather = chroma * 0.9;

      feDispR.setAttribute('scale', Math.max(0, baseScale - chromaDelta));
      feDispG.setAttribute('scale', baseScale);
      feDispB.setAttribute('scale', baseScale + chromaDelta);
      feBlurR.setAttribute('stdDeviation', chromaFeather);
      feBlurB.setAttribute('stdDeviation', chromaFeather);

      feRimImg.setAttribute('href', maps.specular);
      feRimImg.setAttribute('width', w);
      feRimImg.setAttribute('height', h);

      element.style.webkitBackdropFilter = 'url(#' + id + ')';
      element.style.backdropFilter = 'url(#' + id + ')';
      element.style.background = 'rgba(0, 0, 0, ' + options.tint + ')';
      element.style.borderRadius = options.radius + 'px';
      element.style.setProperty('--lg-light-angle', (options.lightAngle + 90) + 'deg');
      element.style.setProperty('--lg-light-intensity', options.lightIntensity);
    }

    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(update, 50);
      });
      ro.observe(element);
    } else {
      window.addEventListener('resize', update);
    }

    update();

    return {
      update: update,
      setOptions: function (newOpts) {
        Object.assign(options, newOpts);
        update();
      },
      destroy: function () {
        if (ro) ro.disconnect();
        window.removeEventListener('resize', update);
        if (svg.parentNode) svg.parentNode.removeChild(svg);
        element.classList.remove('liquid-glass-applied');
        element.style.webkitBackdropFilter = '';
        element.style.backdropFilter = '';
        element.style.background = '';
        element.style.boxShadow = '';
      }
    };
  }

  function numAttr(el, name, fallback) {
    var raw = el.getAttribute(name);
    if (raw === null || raw === '') return fallback;
    var val = parseFloat(raw);
    return isNaN(val) ? fallback : val;
  }

  function initAuto() {
    var targets = document.querySelectorAll('[data-liquid-glass]');
    targets.forEach(function (el) {
      createLiquidGlass(el, {
        radius: numAttr(el, 'data-radius', DEFAULTS.radius),
        frost: numAttr(el, 'data-frost', DEFAULTS.frost),
        tint: numAttr(el, 'data-tint', DEFAULTS.tint),
        scaleMultiplier: numAttr(el, 'data-scale', DEFAULTS.scaleMultiplier),
        bevelWidth: numAttr(el, 'data-bevel-width', DEFAULTS.bevelWidth),
        lensDepth: numAttr(el, 'data-lens-depth', DEFAULTS.lensDepth),
        chromatic: numAttr(el, 'data-chromatic', DEFAULTS.chromatic),
        zoom: numAttr(el, 'data-zoom', DEFAULTS.zoom),
        lightAngle: numAttr(el, 'data-light-angle', DEFAULTS.lightAngle),
        lightIntensity: numAttr(el, 'data-light-intensity', DEFAULTS.lightIntensity)
      });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initAuto);
    } else {
      initAuto();
    }
  }

  return {
    create: createLiquidGlass,
    generateMaps: generateMaps,
    computeRefractionProfile: computeRefractionProfile,
    squircleProfile: squircleProfile,
    initAuto: initAuto,
    DEFAULTS: DEFAULTS
  };
});
