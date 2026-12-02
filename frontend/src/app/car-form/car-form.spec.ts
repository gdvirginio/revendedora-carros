import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CarFormComponent } from './car-form';
import { ApiService } from '../services/api';
import { REGRAS_PADRAO } from '../domain/vehicle-rules';

describe('CarFormComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarFormComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
        {
          provide: ApiService,
          useValue: {
            getAuxiliares: () => of([]),
            getRegras: () => of(REGRAS_PADRAO),
          },
        },
      ],
    }).compileComponents();
  });

  it('não envia o formulário vazio', () => {
    const fixture = TestBed.createComponent(CarFormComponent);
    const componente = fixture.componentInstance;
    componente.regras = REGRAS_PADRAO;
    componente.salvar();
    expect(componente.erros['placa']).toBeTruthy();
    expect(componente.erros['ano_fabricacao']).toBeTruthy();
    expect(componente.erros['quilometragem']).toBeTruthy();
    expect(componente.salvando).toBe(false);
  });
});

describe('CarFormComponent - situação e bloqueio de vendido', () => {
  const carroBase = {
    id_carro: 10,
    placa: 'ABC1D23',
    chassi: '9BWZZZ377VT004251',
    id_cor: 1,
    ano_fabricacao: 2026,
    ano_modelo: 2026,
    valor: 80000,
    quilometragem: 0,
    situacao: 'D',
    id_modelo: 1,
    id_marca: 1,
    acessorios_ids: [],
    versao: 'XEi',
    categoria: 'Sedan',
    combustivel: 'Flex',
    transmissao: 'Automático',
    motorizacao: '2.0',
    portas: 4,
    passageiros: 5,
    condicao: 'novo',
    conservacao: 'otima',
    historico: '',
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  async function montar(idParam: string | null, carroCarregado: any = null) {
    TestBed.resetTestingModule();
    const apiMock = {
      getAuxiliares: vi.fn((tipo: string) => {
        if (tipo === 'marcas') return of([{ id_marca: 1, nome: 'Toyota' }]);
        if (tipo === 'modelos') return of([{ id_modelo: 1, nome: 'Corolla', id_marca: 1 }]);
        if (tipo === 'acessorios') return of([{ id_acessorio: 1, nome: 'Ar Condicionado' }]);
        return of([{ id_cor: 1, nome: 'Preto' }]);
      }),
      getRegras: vi.fn(() => of(REGRAS_PADRAO)),
      getCarro: vi.fn(() => of(carroCarregado)),
      cadastrarCarro: vi.fn((payload: any) => of({ message: 'Veículo cadastrado com sucesso.', carro: { id_carro: 99, ...payload } })),
      atualizarCarro: vi.fn((payload: any) => of({ message: 'Veículo atualizado com sucesso.', carro: payload })),
    };
    await TestBed.configureTestingModule({
      imports: [CarFormComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(idParam ? { id: idParam } : {}) } },
        },
        { provide: ApiService, useValue: apiMock },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(CarFormComponent);
    fixture.detectChanges();
    return { fixture, componente: fixture.componentInstance, apiMock };
  }

  it('oculta situação ao cadastrar e envia como disponível', async () => {
    vi.useFakeTimers();
    const { fixture, componente, apiMock } = await montar(null);
    expect(fixture.nativeElement.querySelector('#situacao')).toBeNull();

    componente.carro = {
      placa: 'ABC1D23',
      chassi: '9BWZZZ377VT004251',
      id_cor: 1,
      ano_fabricacao: 2026,
      ano_modelo: 2026,
      valor: 80000,
      quilometragem: 0,
      situacao: 'V',
      id_modelo: 1,
      acessorios: [],
      versao: 'XEi',
      categoria: 'Sedan',
      combustivel: 'Flex',
      transmissao: 'Automático',
      motorizacao: '2.0',
      portas: 4,
      passageiros: 5,
      condicao: 'novo',
      conservacao: 'otima',
      historico: '',
    };
    componente.salvar();
    expect(apiMock.cadastrarCarro).toHaveBeenCalledTimes(1);
    expect(apiMock.cadastrarCarro).toHaveBeenCalledWith(expect.objectContaining({ situacao: 'D', placa: 'ABC1D23' }));
    vi.clearAllTimers();
  });

  it('exibe situação ao editar veículo disponível e permite marcar como vendido', async () => {
    vi.useFakeTimers();
    const { fixture, componente, apiMock } = await montar('10', { ...carroBase, situacao: 'D' });
    const selectSituacao = fixture.nativeElement.querySelector('#situacao') as HTMLSelectElement | null;
    expect(selectSituacao).not.toBeNull();
    expect(componente.edicaoBloqueada).toBe(false);

    componente.carro.situacao = 'V';
    fixture.detectChanges();
    expect(componente.edicaoBloqueada).toBe(false);
    const submitBtn = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);

    componente.salvar();
    expect(apiMock.atualizarCarro).toHaveBeenCalledTimes(1);
    expect(apiMock.atualizarCarro).toHaveBeenCalledWith(expect.objectContaining({ id_carro: 10, situacao: 'V' }));
    vi.clearAllTimers();
  });

  it('desabilita edição quando o veículo carregado já está vendido', async () => {
    const { fixture, componente, apiMock } = await montar('11', { ...carroBase, id_carro: 11, situacao: 'V' });
    expect(componente.edicaoBloqueada).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Este veículo está marcado como vendido e não pode ser editado.');

    const fieldset = fixture.nativeElement.querySelector('fieldset') as HTMLFieldSetElement;
    const submitBtn = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(fieldset.disabled).toBe(true);
    expect(submitBtn.disabled).toBe(true);

    componente.toggleAcessorio(1);
    expect(componente.carro.acessorios).toEqual([]);

    componente.salvar();
    expect(apiMock.atualizarCarro).not.toHaveBeenCalled();
  });
});
