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
        
        // Check for completion and fetch RFP data from backend
        const checkBackendCompletion = async () => {
            if (checkComplete) return;
            
            try {
                // Fetch all RFPs to find the latest one
                const response = await fetch('http://localhost:8000/api/rfp/dashboard');
                if (response.ok) {
                    const data = await response.json();
                    const rfps = data.rfps || [];
                    
                    if (rfps.length > 0) {
                        // Get the most recent RFP
                        const latestRfp = rfps[0];
                        setRfpId(latestRfp.rfp_id);
                        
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
                        
                        // Check if ALL agents are completed AND proposal is generated
                        const allAgentsComplete = 
                            latestRfp.sales_agent?.status === 'completed' &&
                            latestRfp.technical_agent?.status === 'completed' &&
                            latestRfp.pricing_agent?.status === 'completed' &&
                            (latestRfp.status === 'ready' || latestRfp.current_stage === 'completed');
                        
                        // Also check if proposal text exists
                        if (allAgentsComplete) {
                            // Verify proposal is actually generated
                            const proposalCheck = await fetch(`http://localhost:8000/api/rfp/${latestRfp.rfp_id}/proposal`);
                            if (proposalCheck.ok) {
                                const proposalData = await proposalCheck.json();
                                // Only redirect if proposal text exists and is not placeholder
                                if (proposalData.proposal_text && 
                                    proposalData.proposal_text !== 'Proposal generation in progress...' &&
                                    proposalData.proposal_text.length > 100) {
                                    addLog('All agents completed successfully! Proposal ready!', 'success', 'SUCCESS');
                                    setCheckComplete(true);
                                    // Navigate to report page with RFP ID
                                    setTimeout(() => {
                                        navigate(`/report?rfp=${latestRfp.rfp_id}`);
                                    }, 2000);
                                } else {
                                    addLog('Agents complete. Generating final proposal document...', 'info', 'INFO');
                                }
                            }
                        } else {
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
                    }
                }
            } catch (error) {
                console.error('Error checking backend status:', error);
                addLog('Error connecting to backend: ' + error.message, 'error', 'ERROR');
            }
        };
        
        // Check backend every 2 seconds for real-time updates
        const completionInterval = setInterval(checkBackendCompletion, 2000);
        checkBackendCompletion(); // Check immediately
        
        // Simulate the linear workflow
        const runWorkflow = async () => {
            const startTime = Date.now();
            
            // Stage 0: Document Analysis
            updateAgentStats(0, { status: 'active', progress: 0, phase: 'Initializing' });
            addLog('Document analysis module initialized', 'info', 'INFO');
            addLog('Establishing connection to document source', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 800));
            updateAgentStats(0, { progress: 20, phase: 'Parsing' });
            
            addLog('Document structure detected: PDF format', 'info', 'INFO');
            addLog('Extracting metadata and requirements', 'info', 'INFO');
            updateSystemMetrics();
            await new Promise(r => setTimeout(r, 1200));
            updateAgentStats(0, { progress: 50, phase: 'Analyzing' });
            
            addLog('RFP category: Telecommunications Infrastructure', 'success', 'SUCCESS');
            addLog('Document title extracted: High-Speed Fiber Optic Network Expansion', 'success', 'SUCCESS');
            addLog('Processing technical requirements section', 'info', 'INFO');
            updateMetrics({ totalRequests: 1 });
            await new Promise(r => setTimeout(r, 1000));
            updateAgentStats(0, { progress: 80, phase: 'Validating' });
            
            addLog('Extracted 3 technical specifications', 'success', 'SUCCESS');
            addLog('Document validation completed successfully', 'success', 'SUCCESS');
            addLog('Requirements formatted for downstream processing', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 600));
            updateAgentStats(0, { status: 'completed', progress: 100, tasksCompleted: 5, duration: ((Date.now() - startTime) / 1000).toFixed(1), phase: 'Complete' });
            setActiveStage(1);

            // Stage 1: Technical Matching
            const techStart = Date.now();
            updateAgentStats(1, { status: 'active', progress: 0, phase: 'Initializing' });
            addLog('Technical matching engine initialized', 'info', 'INFO');
            addLog('Received 3 specifications from document analysis', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 800));
            updateAgentStats(1, { progress: 15, phase: 'Querying' });
            
            addLog('Connecting to product catalog database', 'info', 'INFO');
            addLog('Executing product search query', 'info', 'INFO');
            addLog('Running specification matching algorithm', 'info', 'INFO');
            updateSystemMetrics();
            await new Promise(r => setTimeout(r, 1500));
            updateAgentStats(1, { progress: 40, phase: 'Matching' });
            
            addLog('Match found: SKU OEM-FIBER-SM-144 (98% confidence)', 'success', 'SUCCESS');
            updateMetrics({ matchedProducts: 1, accuracy: 98 });
            await new Promise(r => setTimeout(r, 800));
            updateAgentStats(1, { progress: 65, phase: 'Matching' });
            
            addLog('Match found: SKU OEM-ARMORED-DIR (95% confidence)', 'success', 'SUCCESS');
            addLog('Updating product match cache', 'info', 'INFO');
            updateMetrics({ matchedProducts: 2 });
            await new Promise(r => setTimeout(r, 800));
            updateAgentStats(1, { progress: 85, phase: 'Finalizing' });
            
            addLog('Match found: SKU OEM-PATCH-LC-LC (96% confidence)', 'success', 'SUCCESS');
            updateMetrics({ matchedProducts: 3 });
            addLog('Database query completed: 15,247 products scanned', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 600));
            updateAgentStats(1, { status: 'completed', progress: 100, tasksCompleted: 3, duration: ((Date.now() - techStart) / 1000).toFixed(1), phase: 'Complete' });
            setActiveStage(2);

            // Stage 2: Pricing Calculation
            const pricingStart = Date.now();
            updateAgentStats(2, { status: 'active', progress: 0, phase: 'Initializing' });
            addLog('Pricing calculation module initialized', 'info', 'INFO');
            addLog('Processing 3 product line items', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 600));
            updateAgentStats(2, { progress: 20, phase: 'Calculating' });
            
            addLog('Computing unit costs for 5000 units', 'info', 'INFO');
            addLog('Retrieving current pricing data', 'info', 'INFO');
            updateSystemMetrics();
            await new Promise(r => setTimeout(r, 1000));
            updateAgentStats(2, { progress: 50, phase: 'Calculating' });
            
            addLog('Material cost calculated: $15,400.00', 'success', 'SUCCESS');
            await new Promise(r => setTimeout(r, 700));
            updateAgentStats(2, { progress: 70, phase: 'Validating' });
            
            addLog('Service cost: OTDR testing - $800.00', 'info', 'INFO');
            addLog('Service cost: Insertion loss testing - $2,000.00', 'info', 'INFO');
            addLog('Formatting proposal document', 'info', 'INFO');
            await new Promise(r => setTimeout(r, 1000));
            updateAgentStats(2, { progress: 90, phase: 'Finalizing' });
            
            addLog('Total proposal value: $18,200.00', 'success', 'SUCCESS');
            addLog('Proposal document prepared for review', 'success', 'SUCCESS');
            await new Promise(r => setTimeout(r, 600));
            updateAgentStats(2, { status: 'completed', progress: 100, tasksCompleted: 8, duration: ((Date.now() - pricingStart) / 1000).toFixed(1), phase: 'Complete' });

            // Complete
            const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
            addLog(`Processing completed in ${totalTime}s`, 'success', 'SUCCESS');
            addLog('Preparing final proposal document', 'info', 'INFO');
            updateMetrics({ processingSpeed: parseFloat(totalTime) });
            await new Promise(r => setTimeout(r, 800));
            updateAgentStats(2, { status: 'completed', progress: 100, tasksCompleted: 4, duration: ((Date.now() - pricingStart) / 1000).toFixed(1), phase: 'Complete' });
            addLog('✅ All agents completed successfully', 'success', 'SUCCESS');
        };

        runWorkflow();
        
        return () => {
            clearInterval(systemInterval);
            clearInterval(completionInterval);
        };
    }, [navigate, checkComplete]);

    return (
        <div className={styles.container}>
            {/* Header Section */}
            <div className={styles.header}>
                <div className={styles.headerContent}>
                    <h1 className={styles.title}>
                        RFP Processing Workflow
                    </h1>
                    <p className={styles.subtitle}>High-Speed Fiber Optic Network Expansion • MetroCity Telecom</p>
                </div>
                <div className={styles.headerStats}>
                    <div className={styles.headerStat}>
                        <Clock size={18} />
                        <div>
                            <span className={styles.statValue}>{metrics.processingSpeed || '--'}s</span>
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
