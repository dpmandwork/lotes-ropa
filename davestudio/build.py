#!/usr/bin/env python3
"""Genera public/index.html de la app DAVESTUDIO a partir del edificio del artifact.

Uso: python3 build.py <edificio3d.html>
El edificio (3D, plantas, chats y displays) es el mismo código que en Claude; aquí solo
cambian los textos que hablaban de Claude y se añade la puerta (Google + base de datos + avisos).
"""
import pathlib, sys

src = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
here = pathlib.Path(__file__).parent

CAMBIOS = [
    ("aviso='No se pudo conectar. Abre esta página desde tu cuenta de Claude.'",
     "aviso='No se pudo conectar con la base de datos. Revisa la conexión y vuelve a entrar.'"),
    ("'Enviado. Claude te contesta en los comentarios y en el hilo 6.'",
     "'Enviado. El trabajador lo recoge en unos minutos y te avisa.'"),
    ("'Enviado. Borro las fotos de FOTOS_VINTED en unos minutos y te aviso.'",
     "'Enviado. Borro las fotos de FOTOS_VINTED en unos minutos y te aviso.'"),
    ("'Guardado, pero falta tu permiso para avisar a Claude. Pulsa Enviar otra vez y acepta.'",
     "'Guardado.'"),
    ("'Guardado, pero falta tu permiso para avisar a Claude. Vuelve a enviar y acepta.'",
     "'Guardado.'"),
    ("'Guardado. Si Claude no contesta pronto, escribe en el hilo 6 que ya está.'",
     "'Guardado. El trabajador lo recoge en unos minutos.'"),
    ("'No se pudo avisar. Escribe en el hilo 6 «PDF de facturación».'",
     "'No se pudo pedir. Inténtalo otra vez.'"),
    ("<title>Edificio DAVESTUDIO</title>", ""),
    ('<meta name="claude:viewport-fit-sides" content="cover">', ""),
]
for a, b in CAMBIOS:
    n = src.count(a)
    if n == 0:
        print('AVISO: no encontrado ->', a[:70])
    src = src.replace(a, b)

head = (here / 'plantilla_cabecera.html').read_text(encoding='utf-8')
pie = (here / 'plantilla_pie.html').read_text(encoding='utf-8')
out = head + src + pie
(here / 'public' / 'index.html').write_text(out, encoding='utf-8')
print('OK public/index.html', len(out), 'bytes')
