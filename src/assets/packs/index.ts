import cachorro from './animals/cachorro.svg';
import gato from './animals/gato.svg';
import leao from './animals/leao.svg';
import elefante from './animals/elefante.svg';
import macaco from './animals/macaco.svg';
import pato from './animals/pato.svg';

import carro from './vehicles/carro.svg';
import onibus from './vehicles/onibus.svg';
import aviao from './vehicles/aviao.svg';
import caminhao from './vehicles/caminhao.svg';
import barco from './vehicles/barco.svg';
import trem from './vehicles/trem.svg';

import circuloVermelho from './shapes/circulo-vermelho.svg';
import quadradoAzul from './shapes/quadrado-azul.svg';
import trianguloAmarelo from './shapes/triangulo-amarelo.svg';
import estrelaVerde from './shapes/estrela-verde.svg';
import coracaoRosa from './shapes/coracao-rosa.svg';
import retanguloLaranja from './shapes/retangulo-laranja.svg';

import letraA from './alphanum/letra-a.svg';
import letraB from './alphanum/letra-b.svg';
import letraC from './alphanum/letra-c.svg';
import numero1 from './alphanum/numero-1.svg';
import numero2 from './alphanum/numero-2.svg';
import numero3 from './alphanum/numero-3.svg';

export const PACK_ASSETS = {
  animals: { cachorro, gato, leao, elefante, macaco, pato },
  vehicles: { carro, onibus, aviao, caminhao, barco, trem },
  shapes: { circuloVermelho, quadradoAzul, trianguloAmarelo, estrelaVerde, coracaoRosa, retanguloLaranja },
  alphanum: { letraA, letraB, letraC, numero1, numero2, numero3 },
} as const;
