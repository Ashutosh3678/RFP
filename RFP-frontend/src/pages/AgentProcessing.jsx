import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSearch, Microscope, Calculator, CheckCircle, Loader, Terminal, Activity, Database, TrendingUp, Clock, FileCheck, AlertCircle, Server, XCircle, Search, Filter, Download, RefreshCw } from 'lucide-react';
import styles from './AgentProcessing.module.css';

const AgentProcessing = () => {
    const navigate = useNavigate();
    const [activeStage, setActiveStage] = useState(0);
    const [logs, setLogs] = useState([]);
    const [logFilter, setLogFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [metrics, setMetrics] = useState({
        totalRequests: 0,
        matchedProducts: 0,
        processingSpeed: 0,
        accuracy: 0
    });
    const [agentStats, setAgentStats] = useState([
        { name: 'Sales Agent', status: 'queued', progress: 0, tasksCompleted: 0, duration: 0, phase: 'Pending' },
        { name: 'Technical Agent', status: 'queued', progress: 0, tasksCompleted: 0, duration: 0, phase: 'Pending' },
        { name: 'Price Agent', status: 'queued', progress: 0, tasksCompleted: 0, duration: 0, phase: 'Pending' }
    ]);
    const [systemMetrics, setSystemMetrics] = useState({
        cpuUsage: 0,
        memoryUsage: 0,
        networkLatency: 0,
        throughput: 0
    });
    const [rfpId, setRfpId] = useState(null);
    const [checkComplete, setCheckComplete] = useState(false);
    const [wsConnected, setWsConnected] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [startTime] = useState(Date.now());
    const [processingStarted, setProcessingStarted] = useState(false);

    const stages = [
        { id: 0, name: 'Sales Agent', icon: FileSearch, label: 'RFP Document Processing', color: '#0EA5E9', description: 'Extracting requirements and metadata' },
        { id: 1, name: 'Technical Agent', icon: Microscope, label: 'Specification Matching', color: '#8B5CF6', description: 'Matching requirements to product catalog' },
        { id: 2, name: 'Price Agent', icon: Calculator, label: 'Commercial Analysis', color: '#10B981', description: 'Cost calculation and proposal generation' },
    ];

    const addLog = (message, type = 'info', severity = 'INFO') => {
        const timestamp = new Date().toISOString();
        setLogs(prev => [...prev, { 
            timestamp, 
            message, 
            type,
            severity,
            id: Date.now() + Math.random()
        }]);
    };

    const updateAgentStats = (agentIndex, updates) => {
        setAgentStats(prev => {
            const newStats = [...prev];
            newStats[agentIndex] = { ...newStats[agentIndex], ...updates };
            return newStats;
        });
    };

    const updateMetrics = (updates) => {
        setMetrics(prev => ({ ...prev, ...updates }));
    };

    const updateSystemMetrics = () => {
        setSystemMetrics({
            cpuUsage: Math.min(95, 45 + Math.random() * 20),
            memoryUsage: Math.min(90, 60 + Math.random() * 15),
            networkLatency: 15 + Math.random() * 10,
            throughput: 150 + Math.random() * 50
        });
    };

    const filteredLogs = logs.filter(log => {
        const matchesFilter = logFilter === 'all' || log.severity.toLowerCase() === logFilter.toLowerCase();
        const matchesSearch = searchTerm === '' || log.message.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    useEffect(() => {
        const systemInterval = setInterval(updateSystemMetrics, 2000);
        
        // Timer for elapsed time
        const timerInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            setElapsedSeconds(elapsed);
        }, 1000);
        
        // WebSocket connection for real-time logs
        let ws = null;
        let reconnectTimeout = null;
        
        const connectWebSocket = () => {
            try {
                ws = new WebSocket('ws://localhost:8000/ws/logs');
                
                ws.onopen = () => {
                    console.log('WebSocket connected');
                    setWsConnected(true);
                    addLog('Connected to real-time log stream', 'success', 'SUCCESS');
                };
                
                ws.onmessage = (event) => {
                    try {
                        const logData = JSON.parse(event.data);
                        addLog(logData.message, logData.type || 'info', logData.severity || 'INFO');
                    } catch (e) {
                        console.error('Error parsing log message:', e);
                    }
                };
                
                ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    setWsConnected(false);
                };
                
                ws.onclose = () => {
                    console.log('WebSocket disconnected');
                    setWsConnected(false);
                    
                    // Attempt to reconnect after 3 seconds if not on results page
                    if (!checkComplete) {
                        reconnectTimeout = setTimeout(() => {
                            addLog('Attempting to reconnect...', 'info', 'INFO');
                            connectWebSocket();
                        }, 3000);
                    }
                };
            } catch (error) {
                console.error('Failed to connect WebSocket:', error);
                setWsConnected(false);
            }
        };
        
        // Connect WebSocket
        connectWebSocket();
        
        // Check for completion and fetch RFP data from backend
        const checkBackendCompletion = async () => {
            if (checkComplete) return;
            
            // Only check status if we have an RFP ID to track
            if (!rfpId) {
                // Try to get RFP ID from the latest started processing
                try {
                    const dashResponse = await fetch('http://localhost:8000/api/rfp/dashboard');
                    if (dashResponse.ok) {
                        const dashData = await dashResponse.json();
                        const rfps = dashData.rfps || [];
                        if (rfps.length > 0) {
                            // Get the most recent RFP that's in_progress or new
                            const processingRfp = rfps.find(r => r.status === 'in_progress') || rfps[0];
                            if (processingRfp && !processingStarted) {
                                setRfpId(processingRfp.rfp_id);
                                setProcessingStarted(true);
                            }
                        }
                    }
                } catch (err) {
                    console.error('Error fetching RFP list:', err);
                }
                return;
            }
            
            try {
                // Fetch the specific RFP being processed
                const response = await fetch(`http://localhost:8000/api/rfp/${rfpId}`);
                if (response.ok) {
                    const latestRfp = await response.json();
                    
                    console.log('RFP Status:', latestRfp.status, '| Stage:', latestRfp.current_stage, '| ID:', rfpId);
                    
                    // Update agent statuses based on backend data
                        const salesStatus = latestRfp.sales_agent?.status === 'completed' ? 'completed' : 
                                          latestRfp.current_stage === 'sales' ? 'active' : 'queued';
                        const techStatus = latestRfp.technical_agent?.status === 'completed' ? 'completed' : 
                                         latestRfp.current_stage === 'technical' ? 'active' : 'queued';
                        const pricingStatus = latestRfp.pricing_agent?.status === 'completed' ? 'completed' : 
                                            latestRfp.current_stage === 'pricing' ? 'active' : 'queued';
                        
                        // Update agent stats based on backend data
                        updateAgentStats(0, { 
                            status: salesStatus,
                            progress: salesStatus === 'completed' ? 100 : salesStatus === 'active' ? 50 : 0,
                            phase: salesStatus === 'completed' ? 'Complete' : salesStatus === 'active' ? 'Processing' : 'Pending'
                        });
                        updateAgentStats(1, { 
                            status: techStatus,
                            progress: techStatus === 'completed' ? 100 : techStatus === 'active' ? 50 : 0,
                            phase: techStatus === 'completed' ? 'Complete' : techStatus === 'active' ? 'Processing' : 'Pending'
                        });
                        updateAgentStats(2, { 
                            status: pricingStatus,
                            progress: pricingStatus === 'completed' ? 100 : pricingStatus === 'active' ? 50 : 0,
                            phase: pricingStatus === 'completed' ? 'Complete' : pricingStatus === 'active' ? 'Processing' : 'Pending'
                        });
                        
                        // Update active stage based on current stage
                        if (pricingStatus === 'active' || pricingStatus === 'completed') {
                            setActiveStage(2);
                        } else if (techStatus === 'active' || techStatus === 'completed') {
                            setActiveStage(1);
                        } else if (salesStatus === 'active' || salesStatus === 'completed') {
                            setActiveStage(0);
                        }
                        
                        // Check completion based on status
                        if (latestRfp.status === 'ready' && latestRfp.current_stage === 'completed') {
                            // All processing complete, check if we have proposal
                            try {
                                const proposalCheck = await fetch(`http://localhost:8000/api/rfp/${latestRfp.rfp_id}/proposal`);
                                if (proposalCheck.ok) {
                                    const proposalData = await proposalCheck.json();
                                    // Check if proposal exists and is not placeholder
                                    if (proposalData.proposal_text && 
                                        proposalData.proposal_text.length > 100 &&
                                        !proposalData.proposal_text.includes('in progress')) {
                                        console.log('✅ Processing complete, redirecting to results...');
                                        setCheckComplete(true);
                                        // Navigate to report page with RFP ID
                                        setTimeout(() => {
                                            navigate(`/report?rfp=${latestRfp.rfp_id}`);
                                        }, 1500);
                                        return;
                                    }
                                }
                            } catch (err) {
                                console.error('Error checking proposal:', err);
                            }
                        }
                        
                        // Update stage-based logs if not complete
                        if (!checkComplete) {
                            // Add logs based on current stage
                            const stage = latestRfp.current_stage;
                            if (stage === 'sales' || stage === 'sales_complete') {
                                addLog('Sales agent processing RFP...', 'info', 'INFO');
                            } else if (stage === 'technical' || stage === 'technical_complete') {
                                addLog('Technical agent matching specifications...', 'info', 'INFO');
                            } else if (stage === 'pricing') {
                                addLog('Pricing agent calculating costs...', 'info', 'INFO');
                            }
                    }
                } else {
                    console.error('Failed to fetch RFP status');
                }
            } catch (error) {
                console.error('Error checking backend status:', error);
                addLog('Error connecting to backend: ' + error.message, 'error', 'ERROR');
            }
        };
        
        // Check backend every 2 seconds for real-time updates
        const completionInterval = setInterval(checkBackendCompletion, 2000);
        checkBackendCompletion(); // Check immediately
        
        // No mock workflow - using real backend logs via WebSocket
        // Agent status will be updated by checkBackendCompletion based on actual backend state
        
        return () => {
            clearInterval(systemInterval);
            clearInterval(completionInterval);
            clearInterval(timerInterval);
            
            // Clean up WebSocket connection
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.close();
            }
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
            }
        };
    }, [navigate, checkComplete]);

    return (
        <div className={styles.container}>
            {/* Header Section */}
            <div className={styles.header}>
                <div className={styles.headerContent}>
                    <h1 className={styles.title}>
                        RFP Processing Workflow
                        {wsConnected && (
                            <span style={{ 
                                display: 'inline-flex', 
                                alignItems: 'center', 
                                gap: '4px', 
                                marginLeft: '12px', 
                                fontSize: '12px', 
                                color: '#10b981',
                                fontWeight: 'normal'
                            }}>
                                <span style={{
                                    width: '6px',
                                    height: '6px',
                                    borderRadius: '50%',
                                    backgroundColor: '#10b981',
                                    animation: 'pulse 2s ease-in-out infinite'
                                }}></span>
                                Live
                            </span>
                        )}
                    </h1>
                    <p className={styles.subtitle}>High-Speed Fiber Optic Network Expansion • MetroCity Telecom</p>
                </div>
                <div className={styles.headerStats}>
                    <div className={styles.headerStat}>
                        <Clock size={18} />
                        <div>
                            <span className={styles.statValue}>{elapsedSeconds}s</span>
                            <span className={styles.statLabel}>Elapsed Time</span>
                        </div>
                    </div>
                    <div className={styles.headerStat}>
                        <Database size={18} />
                        <div>
                            <span className={styles.statValue}>{metrics.matchedProducts}/3</span>
                            <span className={styles.statLabel}>Items Matched</span>
                        </div>
                    </div>
                    <div className={styles.headerStat}>
                        <TrendingUp size={18} />
                        <div>
                            <span className={styles.statValue}>{metrics.accuracy || '--'}%</span>
                            <span className={styles.statLabel}>Confidence</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Grid Layout */}
            <div className={styles.mainGrid}>
                {/* Left Column - Agent Cards */}
                <div className={styles.leftColumn}>
                    {/* Architectural Flow Diagram */}
                    <div className={styles.architecturalFlow}>
                        <div className={styles.flowTitle}>Processing Pipeline</div>
                        {stages.map((stage, index) => {
                            const isActive = index === activeStage;
                            const isCompleted = index < activeStage;
                            const stats = agentStats[index];
                            return (
                                <React.Fragment key={`flow-${stage.id}`}>
                                    <div className={`${styles.flowNode} ${isActive ? styles.flowActive : ''} ${isCompleted ? styles.flowCompleted : ''}`}>
                                        <div className={styles.flowIcon}>
                                            <stage.icon size={16} />
                                        </div>
                                        <span>{stage.name}</span>
                                        {isActive && (
                                            <div className={styles.flowPulse}></div>
                                        )}
                                    </div>
                                    {index < stages.length - 1 && (
                                        <div className={styles.flowConnector}>
                                            <div className={`${styles.flowLine} ${(isActive || isCompleted) ? styles.flowLineActive : ''}`}>
                                                {isActive && (
                                                    <>
                                                        <div className={styles.flowParticle} style={{ animationDelay: '0s' }}></div>
                                                        <div className={styles.flowParticle} style={{ animationDelay: '0.5s' }}></div>
                                                        <div className={styles.flowParticle} style={{ animationDelay: '1s' }}></div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </div>
                    
                    <div className={styles.stageContainer}>
                        {stages.map((stage, index) => {
                            const isActive = index === activeStage;
                            const isCompleted = index < activeStage;
                            const stats = agentStats[index];

                            return (
                                <div key={stage.id} className={`${styles.stageCard} ${isActive ? styles.active : ''} ${isCompleted ? styles.completed : ''} glass-panel`}>
                                    {/* Data Flow Animation */}
                                    {isActive && (
                                        <>
                                            <div className={styles.dataFlowTop}>
                                                <div className={styles.dataStream} style={{ animationDelay: '0s' }}></div>
                                                <div className={styles.dataStream} style={{ animationDelay: '0.3s' }}></div>
                                                <div className={styles.dataStream} style={{ animationDelay: '0.6s' }}></div>
                                            </div>
                                            <div className={styles.cardGlow} style={{ '--glow-color': stage.color }}></div>
                                        </>
                                    )}
                                    <div className={styles.cardHeader}>
                                        <div className={`${styles.iconWrapper} ${isActive ? styles.iconActive : ''}`} style={{ background: `${stage.color}15`, color: stage.color, border: `2px solid ${stage.color}30` }}>
                                            {isCompleted ? <CheckCircle size={22} /> : <stage.icon size={22} />}
                                            {isActive && <div className={styles.iconRipple} style={{ borderColor: stage.color }}></div>}
                                        </div>
                                        <div className={styles.stageInfo}>
                                            <h3>{stage.name}</h3>
                                            <p>{stage.description}</p>
                                        </div>
                                        <div className={styles.statusBadge} data-status={stats.status}>
                                            {stats.status === 'active' && <Loader className={styles.spinner} size={12} />}
                                            {stats.status === 'completed' && <CheckCircle size={12} />}
                                            {stats.status === 'queued' && <Clock size={12} />}
                                            {stats.status === 'failed' && <XCircle size={12} />}
                                            <span>{stats.status.charAt(0).toUpperCase() + stats.status.slice(1)}</span>
                                        </div>
                                    </div>
                                    
                                    {/* Progress Bar */}
                                    {stats.status !== 'queued' && (
                                        <div className={styles.progressContainer}>
                                            <div className={styles.progressLabel}>
                                                <span className={styles.progressPhase}>{stats.phase}</span>
                                                <span className={styles.progressPercent}>{stats.progress}%</span>
                                            </div>
                                            <div className={styles.progressBar}>
                                                <div 
                                                    className={styles.progressFill} 
                                                    style={{ width: `${stats.progress}%`, background: stage.color }}
                                                ></div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Agent Metrics */}
                                    <div className={styles.agentMetrics}>
                                        <div className={styles.metricItem}>
                                            <FileCheck size={14} />
                                            <span>{stats.tasksCompleted} tasks completed</span>
                                        </div>
                                        <div className={styles.metricItem}>
                                            <Clock size={14} />
                                            <span>{stats.duration > 0 ? `${stats.duration}s` : '--'}</span>
                                        </div>
                                    </div>
                                    
                                    {isActive && (
                                        <div className={styles.activeIndicator} style={{ borderLeft: `3px solid ${stage.color}` }}></div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* System Health Monitor */}
                    <div className={`${styles.systemHealth} glass-panel`}>
                        <div className={styles.sectionHeader}>
                            <Server size={18} />
                            <h3>System Resources</h3>
                        </div>
                        <div className={styles.resourceMetrics}>
                            <div className={styles.resourceItem}>
                                <div className={styles.resourceLabel}>
                                    <span>CPU Usage</span>
                                    <span className={styles.resourceValue}>{systemMetrics.cpuUsage.toFixed(1)}%</span>
                                </div>
                                <div className={styles.resourceBar}>
                                    <div 
                                        className={styles.resourceFill} 
                                        style={{ width: `${systemMetrics.cpuUsage}%`, background: systemMetrics.cpuUsage > 80 ? '#EF4444' : '#06B6D4' }}
                                    ></div>
                                </div>
                            </div>
                            <div className={styles.resourceItem}>
                                <div className={styles.resourceLabel}>
                                    <span>Memory</span>
                                    <span className={styles.resourceValue}>{systemMetrics.memoryUsage.toFixed(1)}%</span>
                                </div>
                                <div className={styles.resourceBar}>
                                    <div 
                                        className={styles.resourceFill} 
                                        style={{ width: `${systemMetrics.memoryUsage}%`, background: '#8B5CF6' }}
                                    ></div>
                                </div>
                            </div>
                            <div className={styles.resourceItem}>
                                <div className={styles.resourceLabel}>
                                    <span>Network Latency</span>
                                    <span className={styles.resourceValue}>{systemMetrics.networkLatency.toFixed(0)}ms</span>
                                </div>
                                <div className={styles.resourceBar}>
                                    <div 
                                        className={styles.resourceFill} 
                                        style={{ width: `${(systemMetrics.networkLatency / 50) * 100}%`, background: '#10B981' }}
                                    ></div>
                                </div>
                            </div>
                            <div className={styles.resourceItem}>
                                <div className={styles.resourceLabel}>
                                    <span>Throughput</span>
                                    <span className={styles.resourceValue}>{systemMetrics.throughput.toFixed(0)} req/s</span>
                                </div>
                                <div className={styles.resourceBar}>
                                    <div 
                                        className={styles.resourceFill} 
                                        style={{ width: `${(systemMetrics.throughput / 250) * 100}%`, background: '#F59E0B' }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Processing Logs */}
                <div className={styles.rightColumn}>
                    <div className={`${styles.terminal} glass-panel`}>
                        <div className={styles.terminalHeader}>
                            <div className={styles.terminalTitle}>
                                <Terminal size={16} />
                                <span>Processing Logs</span>
                                <span className={styles.logCount}>({filteredLogs.length})</span>
                            </div>
                            <div className={styles.logControls}>
                                <div className={styles.searchBox}>
                                    <Search size={14} />
                                    <input 
                                        type="text" 
                                        placeholder="Search logs..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className={styles.searchInput}
                                    />
                                </div>
                                <select 
                                    value={logFilter} 
                                    onChange={(e) => setLogFilter(e.target.value)}
                                    className={styles.filterSelect}
                                >
                                    <option value="all">All Levels</option>
                                    <option value="info">Info</option>
                                    <option value="success">Success</option>
                                    <option value="warning">Warning</option>
                                    <option value="error">Error</option>
                                </select>
                                <button className={styles.iconButton} title="Export logs">
                                    <Download size={14} />
                                </button>
                            </div>
                        </div>
                        <div className={styles.logContent}>
                            {filteredLogs.map((log) => (
                                <div key={log.id} className={`${styles.logLine} ${styles[log.severity.toLowerCase()]}`}>
                                    <span className={styles.timestamp}>{new Date(log.timestamp).toLocaleTimeString()}</span>
                                    <span className={styles.logSeverity} data-severity={log.severity}>{log.severity}</span>
                                    <span className={styles.message}>{log.message}</span>
                                </div>
                            ))}
                            {filteredLogs.length === 0 && (
                                <div className={styles.emptyState}>
                                    <Terminal size={32} />
                                    <p>No logs match the current filter</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AgentProcessing;
