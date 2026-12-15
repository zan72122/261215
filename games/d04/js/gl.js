// WebGL の小さな補助
'use strict';
var GLH = (function () {
  function compile(gl, type, src, name) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s);
      var lines = src.split('\n').map(function (l, i) { return (i + 1) + ': ' + l; }).join('\n');
      console.error('shader error [' + name + ']\n' + log + '\n' + lines);
      throw new Error('shader ' + name + ': ' + log);
    }
    return s;
  }
  function program(gl, vs, fs, name) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs, name + '.vs'));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs, name + '.fs'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('link ' + name + ': ' + gl.getProgramInfoLog(p));
    }
    var o = { p: p, u: {}, a: {}, name: name, tex: 0 };
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), i;
    for (i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      var nm = info.name.replace(/\[0\]$/, '');
      o.u[nm] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size };
    }
    n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (i = 0; i < n; i++) {
      var ai = gl.getActiveAttrib(p, i);
      o.a[ai.name] = gl.getAttribLocation(p, ai.name);
    }
    return o;
  }
  // 型に合わせて uniform を設定
  function set(gl, prog, name, v) {
    var u = prog.u[name];
    if (!u) return;
    switch (u.type) {
      case gl.FLOAT: if (u.size > 1) gl.uniform1fv(u.loc, v); else gl.uniform1f(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
      case gl.INT: case gl.SAMPLER_2D: gl.uniform1i(u.loc, v); break;
    }
  }
  function buffer(gl, data, target, usage) {
    var b = gl.createBuffer();
    gl.bindBuffer(target || gl.ARRAY_BUFFER, b);
    gl.bufferData(target || gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    return b;
  }
  // attrs: [[name, size], ...] interleaved float
  function bindAttrs(gl, prog, buf, attrs) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    var stride = 0, i;
    for (i = 0; i < attrs.length; i++) stride += attrs[i][1];
    var off = 0;
    for (i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    for (i = 0; i < attrs.length; i++) {
      var loc = prog.a[attrs[i][0]];
      if (loc !== undefined && loc >= 0) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, attrs[i][1], gl.FLOAT, false, stride * 4, off * 4);
      }
      off += attrs[i][1];
    }
  }
  function texture(gl, opt) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    var wrap = opt.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, opt.mip ? gl.LINEAR_MIPMAP_LINEAR : (opt.nearest ? gl.NEAREST : gl.LINEAR));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, opt.nearest ? gl.NEAREST : gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (opt.source) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, opt.source);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, opt.w, opt.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, opt.data || null);
    }
    if (opt.mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  return { program: program, set: set, buffer: buffer, bindAttrs: bindAttrs, texture: texture };
})();
