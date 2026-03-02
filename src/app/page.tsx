'use client';

import { useState, useEffect } from 'react';
import { 
  Settings, Upload, Send, Copy, Check, Trash2, 
  Download, Sparkles, Cpu, MessageSquare, Save, Clock,
  FileText
} from 'lucide-react';
import axios from 'axios';

interface Annotation {
  id: string;
  inputText: string;
  results: {
    doubao: string;
    deepseek: string;
    yuanbao: string;
  };
  status: 'pending' | 'need' | 'no-need';
  labels: string[];
  notes: string;
  timestamp: number;
}

const MODELS = [
  { id: 'doubao', name: '豆包', icon: Sparkles, provider: '火山引擎' },
  { id: 'deepseek', name: 'DeepSeek', icon: Cpu, provider: 'DeepSeek' },
  { id: 'yuanbao', name: '元宝', icon: MessageSquare, provider: '腾讯' },
];

const DEFAULT_LABELS = ['需要重写', '语法错误', '事实错误', '不完整', '优质内容', '其他'];

export default function Home() {
  const [inputText, setInputText] = useState('');
  const [apiKeys, setApiKeys] = useState({
    doubao: '',
    deepseek: '',
    yuanbao: '',
  });
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState<{ [key: string]: boolean }>({});
  const [results, setResults] = useState<{ [key: string]: string }>({});
  const [copied, setCopied] = useState<{ [key: string]: boolean }>({});
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [currentStatus, setCurrentStatus] = useState<'pending' | 'need' | 'no-need'>('pending');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [customLabels, setCustomLabels] = useState<string[]>(DEFAULT_LABELS);
  const [showLabelInput, setShowLabelInput] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [selectedModels, setSelectedModels] = useState(['doubao', 'deepseek', 'yuanbao']);

  useEffect(() => {
    const savedKeys = localStorage.getItem('apiKeys');
    if (savedKeys) {
      setApiKeys(JSON.parse(savedKeys));
    }
    const savedAnnotations = localStorage.getItem('annotations');
    if (savedAnnotations) {
      setAnnotations(JSON.parse(savedAnnotations));
    }
    const savedLabels = localStorage.getItem('customLabels');
    if (savedLabels) {
      setCustomLabels(JSON.parse(savedLabels));
    }
  }, []);

  const saveApiKeys = () => {
    localStorage.setItem('apiKeys', JSON.stringify(apiKeys));
    setShowSettings(false);
  };

  const callDoubao = async (text: string) => {
    if (!apiKeys.doubao) throw new Error('请配置豆包API Key');
    const response = await axios.post(
      'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      {
        model: 'doubao-pro-32k',
        messages: [{ role: 'user', content: text }],
        max_tokens: 4096,
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKeys.doubao}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data.choices[0]?.message?.content || '无返回结果';
  };

  const callDeepSeek = async (text: string) => {
    if (!apiKeys.deepseek) throw new Error('请配置DeepSeek API Key');
    const response = await axios.post(
      'https://api.deepseek.com/v1/chat/completions',
      {
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: text }],
        max_tokens: 4096,
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKeys.deepseek}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data.choices[0]?.message?.content || '无返回结果';
  };

  const callYuanbao = async (text: string) => {
    if (!apiKeys.yuanbao) throw new Error('请配置元宝 API Key');
    const response = await axios.post(
      'https://api.hunyuan.cloud.tencent.com/hunyuan/v1/chatcompletion',
      {
        model: 'hunyuan-latest',
        messages: [{ role: 'user', content: text }],
        max_tokens: 4096,
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKeys.yuanbao}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data.choices[0]?.message?.content || '无返回结果';
  };

  const handleCallAI = async () => {
    if (!inputText.trim()) return;
    
    setResults({});
    setLoading({});
    selectedModels.forEach(m => {
      setLoading(prev => ({ ...prev, [m]: true }));
    });

    const promises = selectedModels.map(async (model) => {
      try {
        let result = '';
        if (model === 'doubao') {
          result = await callDoubao(inputText);
        } else if (model === 'deepseek') {
          result = await callDeepSeek(inputText);
        } else if (model === 'yuanbao') {
          result = await callYuanbao(inputText);
        }
        setResults(prev => ({ ...prev, [model]: result }));
      } catch (error: unknown) {
        const errMsg = error instanceof Error ? error.message : '未知错误';
        setResults(prev => ({ 
          ...prev, 
          [model]: `调用失败: ${errMsg}` 
        }));
      } finally {
        setLoading(prev => ({ ...prev, [model]: false }));
      }
    });

    await Promise.all(promises);
  };

  const handleSaveAnnotation = () => {
    const annotation: Annotation = {
      id: Date.now().toString(),
      inputText,
      results: {
        doubao: results.doubao || '',
        deepseek: results.deepseek || '',
        yuanbao: results.yuanbao || '',
      },
      status: currentStatus,
      labels: selectedLabels,
      notes,
      timestamp: Date.now(),
    };
    const newAnnotations = [annotation, ...annotations];
    setAnnotations(newAnnotations);
    localStorage.setItem('annotations', JSON.stringify(newAnnotations));
    
    setInputText('');
    setResults({});
    setCurrentStatus('pending');
    setSelectedLabels([]);
    setNotes('');
  };

  const handleDeleteAnnotation = (id: string) => {
    const newAnnotations = annotations.filter(a => a.id !== id);
    setAnnotations(newAnnotations);
    localStorage.setItem('annotations', JSON.stringify(newAnnotations));
  };

  const handleExport = (format: 'json' | 'csv') => {
    let content = '';
    if (format === 'json') {
      content = JSON.stringify(annotations, null, 2);
    } else {
      const headers = ['ID', '输入文本', '状态', '标签', '备注', '时间'];
      const rows = annotations.map(a => [
        a.id,
        `"${a.inputText.substring(0, 50).replace(/"/g, '""')}..."`,
        a.status,
        `"${a.labels.join(';')}"`,
        `"${a.notes.replace(/"/g, '""')}"`,
        new Date(a.timestamp).toLocaleString()
      ]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    }
    
    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `annotations.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied({ [key]: true });
    setTimeout(() => setCopied({}), 2000);
  };

  const handleAddLabel = () => {
    if (newLabel.trim() && !customLabels.includes(newLabel.trim())) {
      const updated = [...customLabels, newLabel.trim()];
      setCustomLabels(updated);
      localStorage.setItem('customLabels', JSON.stringify(updated));
      setNewLabel('');
      setShowLabelInput(false);
    }
  };

  const toggleModel = (modelId: string) => {
    setSelectedModels(prev => 
      prev.includes(modelId) 
        ? prev.filter(m => m !== modelId)
        : [...prev, modelId]
    );
  };

  return (
    <div className="min-h-screen p-4 md:p-8" style={{ background: 'var(--background)' }}>
      <div className="max-w-7xl mx-auto">
        <header className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, var(--accent) 0%, #ff6b8a 100%)' }}>
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              AI Data Labeler
            </h1>
          </div>
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className="btn-secondary flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">API配置</span>
          </button>
        </header>

        {showSettings && (
          <div className="card-glow rounded-xl p-6 mb-6 slide-in" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            <h3 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>API Key 配置</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {MODELS.map(model => (
                <div key={model.id}>
                  <label className="block text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
                    {model.name} API Key
                  </label>
                  <input
                    type="password"
                    value={apiKeys[model.id as keyof typeof apiKeys]}
                    onChange={e => setApiKeys({ ...apiKeys, [model.id]: e.target.value })}
                    placeholder={`输入${model.name} API Key`}
                    className="input-field"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end mt-4">
              <button onClick={saveApiKeys} className="btn-primary">
                保存配置
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-glow rounded-xl p-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  输入文档
                </h2>
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {inputText.length} 字符
                </span>
              </div>
              <textarea
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                placeholder="输入需要标注的文本内容..."
                className="input-field mb-4"
                rows={6}
              />
              
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex gap-2">
                  {MODELS.map(model => (
                    <button
                      key={model.id}
                      onClick={() => toggleModel(model.id)}
                      className={`px-3 py-1.5 rounded-lg text-sm flex items-center gap-1.5 transition-all ${
                        selectedModels.includes(model.id)
                          ? 'btn-primary'
                          : 'btn-secondary'
                      }`}
                    >
                      <model.icon className="w-3.5 h-3.5" />
                      {model.name}
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleCallAI}
                  disabled={!inputText.trim() || selectedModels.length === 0}
                  className="btn-primary flex items-center gap-2 ml-auto"
                >
                  <Send className="w-4 h-4" />
                  调用AI
                </button>
              </div>
            </div>

            {Object.keys(results).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {MODELS.map(model => (
                  <div 
                    key={model.id}
                    className="card-glow rounded-xl overflow-hidden slide-in"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center gap-2">
                        <model.icon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                        <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                          {model.name}
                        </span>
                      </div>
                      {loading[model.id] ? (
                        <div className="w-4 h-4 rounded-full pulse-glow" style={{ background: 'var(--accent)' }} />
                      ) : results[model.id] ? (
                        <button
                          onClick={() => copyToClipboard(results[model.id], model.id)}
                          className="p-1 rounded hover:bg-white/10 transition-colors"
                        >
                          {copied[model.id] ? (
                            <Check className="w-4 h-4" style={{ color: 'var(--success)' }} />
                          ) : (
                            <Copy className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                          )}
                        </button>
                      ) : null}
                    </div>
                    <div 
                      className="p-4 max-h-80 overflow-y-auto scrollbar-thin"
                      style={{ background: 'var(--primary)' }}
                    >
                      {loading[model.id] ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin w-6 h-6 border-2 rounded-full" 
                            style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} 
                          />
                        </div>
                      ) : results[model.id] ? (
                        <pre 
                          className="text-sm whitespace-pre-wrap font-mono"
                          style={{ color: 'var(--text-primary)', fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {results[model.id]}
                        </pre>
                      ) : (
                        <p className="text-sm text-center" style={{ color: 'var(--text-secondary)' }}>
                          等待调用...
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="card-glow rounded-xl p-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
                标注
              </h2>
              
              <div className="mb-4">
                <label className="block text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
                  标注状态
                </label>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { id: 'pending', label: '待标注', class: 'status-pending' },
                    { id: 'need', label: '需要标注', class: 'status-need' },
                    { id: 'no-need', label: '不需要', class: 'status-no-need' },
                  ].map(status => (
                    <button
                      key={status.id}
                      onClick={() => setCurrentStatus(status.id as 'pending' | 'need' | 'no-need')}
                      className={`status-badge ${status.class} ${
                        currentStatus === status.id ? 'ring-2 ring-offset-2 ring-offset-[var(--card)]' : ''
                      }`}
                      style={currentStatus === status.id ? { 
                        ['--tw-ring-color' as any]: 'var(--accent)'
                      } : {}}
                    >
                      {status.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
                  标签
                </label>
                <div className="flex flex-wrap gap-2">
                  {customLabels.map(label => (
                    <button
                      key={label}
                      onClick={() => setSelectedLabels(prev => 
                        prev.includes(label) 
                          ? prev.filter(l => l !== label)
                          : [...prev, label]
                      )}
                      className={`px-3 py-1 rounded-full text-sm transition-all ${
                        selectedLabels.includes(label)
                          ? 'btn-primary'
                          : 'btn-secondary'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  {showLabelInput ? (
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={newLabel}
                        onChange={e => setNewLabel(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleAddLabel()}
                        placeholder="新标签"
                        className="input-field px-2 py-1 w-20"
                        autoFocus
                      />
                      <button onClick={handleAddLabel} className="btn-secondary px-2">
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowLabelInput(true)}
                      className="btn-secondary px-3 py-1 text-sm"
                    >
                      + 添加
                    </button>
                  )}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
                  备注
                </label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="添加备注..."
                  className="input-field"
                  rows={3}
                />
              </div>

              <button
                onClick={handleSaveAnnotation}
                disabled={!inputText.trim() && Object.keys(results).length === 0}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                保存标注
              </button>
            </div>

            <div className="card-glow rounded-xl p-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  标注历史
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleExport('json')}
                    className="btn-secondary p-2"
                    title="导出JSON"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleExport('csv')}
                    className="btn-secondary p-2"
                    title="导出CSV"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-3 max-h-96 overflow-y-auto scrollbar-thin">
                {annotations.length === 0 ? (
                  <p className="text-sm text-center py-4" style={{ color: 'var(--text-secondary)' }}>
                    暂无标注记录
                  </p>
                ) : (
                  annotations.map(annotation => (
                    <div 
                      key={annotation.id}
                      className="p-3 rounded-lg"
                      style={{ background: 'var(--primary)', border: '1px solid var(--border)' }}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <span 
                          className={`status-badge ${
                            annotation.status === 'need' ? 'status-need' :
                            annotation.status === 'no-need' ? 'status-no-need' : 'status-pending'
                          }`}
                        >
                          {annotation.status === 'need' ? '需要标注' :
                           annotation.status === 'no-need' ? '不需要' : '待标注'}
                        </span>
                        <button
                          onClick={() => handleDeleteAnnotation(annotation.id)}
                          className="p-1 rounded hover:bg-red-500/20 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                        </button>
                      </div>
                      <p className="text-sm mb-2 line-clamp-2" style={{ color: 'var(--text-primary)' }}>
                        {annotation.inputText.substring(0, 60)}...
                      </p>
                      <div className="flex flex-wrap gap-1 mb-1">
                        {annotation.labels.slice(0, 3).map(label => (
                          <span 
                            key={label}
                            className="text-xs px-2 py-0.5 rounded"
                            style={{ background: 'var(--card)', color: 'var(--text-secondary)' }}
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <Clock className="w-3 h-3" />
                        {new Date(annotation.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
