import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { DashboardComponent } from './dashboard';
import { ApiService } from '../services/api';

describe('DashboardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            getCarros: () => of([]),
            getStats: () => of({ total: 0, disponiveis: 0, vendidos: 0, por_condicao: { novo: 0, seminovo: 0, usado: 0, velho: 0, indefinida: 0 } }),
            getAuxiliares: () => of([]),
          },
        },
      ],
    }).compileComponents();
  });

  it('combina filtros de quilometragem, ano e classificação', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const componente = fixture.componentInstance;
    componente.carros = [
      { id_carro: 1, placa: 'ABC1D23', chassi: 'CHASSI1', modelo: 'Civic', marca: 'Honda', cor: 'Preto', ano: 2024, quilometragem: 10000, situacao: 'D', condicao: 'seminovo', id_marca: 2 },
      { id_carro: 2, placa: 'DEF2B32', chassi: 'CHASSI2', modelo: 'Uno', marca: 'Fiat', cor: 'Vermelho', ano: 2008, quilometragem: 180000, situacao: 'V', condicao: 'velho', id_marca: 4 },
    ];
    componente.filtro.kmMax = 30000;
    componente.filtro.anoMin = 2020;
    componente.filtro.condicao = 'seminovo';
    componente.aplicarFiltros();
    expect(componente.carrosFiltrados.map((carro) => carro.id_carro)).toEqual([1]);
  });
});

describe('DashboardComponent - bloqueio de veículo vendido', () => {
  const carrosLista = [
    { id_carro: 1, placa: 'ABC1D23', chassi: 'CHASSI1', modelo: 'Corolla', marca: 'Toyota', cor: 'Preto', ano: 2024, ano_modelo: 2024, valor: 90000, quilometragem: 10000, situacao: 'D', condicao: 'seminovo', conservacao: 'otima', id_marca: 1, acessorios: [] },
    { id_carro: 2, placa: 'DEF2B32', chassi: 'CHASSI2', modelo: 'Civic', marca: 'Honda', cor: 'Prata', ano: 2023, ano_modelo: 2023, valor: 95000, quilometragem: 15000, situacao: 'R', condicao: 'seminovo', conservacao: 'otima', id_marca: 2, acessorios: [] },
    { id_carro: 3, placa: 'GHI3C45', chassi: 'CHASSI3', modelo: 'Uno', marca: 'Fiat', cor: 'Vermelho', ano: 2008, ano_modelo: 2008, valor: 22000, quilometragem: 180000, situacao: 'V', condicao: 'velho', conservacao: 'ruim', id_marca: 4, acessorios: [] },
  ];

  async function montar(carros = carrosLista) {
    TestBed.resetTestingModule();
    const apiMock = {
      getCarros: vi.fn(() => of(carros.map((item) => ({ ...item })))),
      getStats: vi.fn(() => of({ total: carros.length, disponiveis: 1, reservados: 1, vendidos: 1, por_condicao: { novo: 0, seminovo: 2, usado: 0, velho: 1, indefinida: 0 } })),
      getAuxiliares: vi.fn(() => of([])),
      alterarSituacao: vi.fn((_id: number, situacao: string) => of({ message: 'Situação atualizada.', situacao })),
    };
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: apiMock },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardComponent);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, router, apiMock };
  }

  function botoesEditarTabela(el: HTMLElement): HTMLButtonElement[] {
    return Array.from(el.querySelectorAll('tbody tr')).map((linha) => {
      const botoes = Array.from(linha.querySelectorAll('button'));
      return botoes.find((btn) => btn.textContent?.trim() === 'Editar') as HTMLButtonElement;
    });
  }

  it('desabilita editar na tabela e no modal para veículo vendido e impede navegação', async () => {
    const { fixture, componente, router } = await montar();
    const navegarSpy = vi.spyOn(router, 'navigate');
    const botoes = botoesEditarTabela(fixture.nativeElement);

    // Ordenação padrão é id-desc: [id 3 (V), id 2 (R), id 1 (D)]
    expect(botoes[0].disabled).toBe(true);
    expect(botoes[1].disabled).toBe(false);
    expect(botoes[2].disabled).toBe(false);

    const carroVendido = componente.carrosFiltrados.find((c) => c.situacao === 'V');
    const carroDisponivel = componente.carrosFiltrados.find((c) => c.situacao === 'D');

    componente.verDetalhes(carroVendido);
    fixture.detectChanges();
    const botaoModalEditar = fixture.nativeElement.querySelector('.modal-footer .btn-primary') as HTMLButtonElement;
    expect(botaoModalEditar.disabled).toBe(true);

    componente.editar(carroVendido);
    expect(navegarSpy).not.toHaveBeenCalled();

    componente.editar(carroDisponivel);
    expect(navegarSpy).toHaveBeenCalledWith(['/cadastrar'], { queryParams: { id: carroDisponivel.id_carro } });
  });

  it('desabilita editar ao marcar veículo como vendido pela tabela e reabilita ao reabrir', async () => {
    const { fixture, componente } = await montar([carrosLista[0]]);
    expect(botoesEditarTabela(fixture.nativeElement)[0].disabled).toBe(false);

    componente.alterarSituacao(componente.carrosFiltrados[0], 'V');
    fixture.detectChanges();
    expect(botoesEditarTabela(fixture.nativeElement)[0].disabled).toBe(true);

    componente.alterarSituacao(componente.carrosFiltrados[0], 'D');
    fixture.detectChanges();
    expect(botoesEditarTabela(fixture.nativeElement)[0].disabled).toBe(false);
  });
});
