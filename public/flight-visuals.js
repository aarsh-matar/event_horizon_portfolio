function trace(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
}

export function drawCockpit(ctx, width, height) {
  ctx.save();
  ctx.scale(width / 1000, height / 520);
  const hull = ctx.createLinearGradient(0, 385, 0, 520);
  hull.addColorStop(0, '#353641');
  hull.addColorStop(.34, '#1c1e28');
  hull.addColorStop(1, '#080a10');
  trace(ctx, [[0,0],[58,0],[143,420],[304,449],[696,449],[857,420],[942,0],[1000,0],[1000,520],[0,520]]);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();

  trace(ctx, [[58,0],[143,420],[304,449],[696,449],[857,420],[942,0]]);
  ctx.lineWidth = 2.7;
  ctx.strokeStyle = '#ba9475';
  ctx.stroke();
  trace(ctx, [[35,0],[117,433],[298,467],[702,467],[883,433],[965,0]]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#74727a';
  ctx.stroke();
  trace(ctx, [[0,469],[150,464],[282,488],[718,488],[850,464],[1000,469]]);
  ctx.strokeStyle = '#414451';
  ctx.stroke();

  ctx.fillStyle = '#0a0c14';
  ctx.fillRect(332, 475, 336, 32);
  ctx.strokeStyle = '#6f6255';
  ctx.strokeRect(332, 475, 336, 32);
  ctx.font = '14px monospace';
  ctx.fillStyle = '#ffc993';
  ctx.textAlign = 'center';
  ctx.fillText('ASTEROID DEFLECTION', 500, 496);
  for (const x of [204, 222, 240, 753, 771, 789]) ctx.fillRect(x, 491, 7, 4);
  ctx.restore();
}

export function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rotation);
  const points = rock.edges.map((edge, index) => {
    const angle = index * Math.PI * 2 / rock.edges.length;
    return [Math.cos(angle) * rock.radius * edge, Math.sin(angle) * rock.radius * edge];
  });
  trace(ctx, points);
  ctx.closePath();
  const stone = ctx.createLinearGradient(-rock.radius, -rock.radius, rock.radius, rock.radius);
  stone.addColorStop(0, '#c29f86');
  stone.addColorStop(.34, '#76665f');
  stone.addColorStop(1, '#25232b');
  ctx.fillStyle = stone;
  ctx.fill();
  ctx.clip();

  const axis = [-rock.radius * .18, -rock.radius * .2];
  for (let i = 0; i < points.length; i++) {
    trace(ctx, [axis, points[i], points[(i + 1) % points.length]]);
    ctx.closePath();
    ctx.fillStyle = i % 3 === 0 ? '#dec8af25' : '#140c1835';
    ctx.fill();
  }
  trace(ctx, points);
  ctx.closePath();
  ctx.lineWidth = Math.max(1.2, rock.radius * .032);
  ctx.strokeStyle = '#d5ad8c9c';
  ctx.stroke();
  ctx.restore();
}
